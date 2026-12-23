/**
 * 22.12.2026 (egasi, «Mijozga taqdimot», 1-bosqich): loyihaning oʻzidan 6–10 koʻrinish — kamera, nom va izoh.
 * Kameralar «Avtomat rakurslar» dan (scene/rakurslar.ts); bu yerda: tartib, relyef, devor ichiga tushgan kamerani surish va matn.
 * Matndagi har son va har narsa loyihadan olinadi: loyihada yoʻq narsa yozilmaydi va koʻrsatilmaydi.
 * Sof modul. Koordinatalar — mahalliy metr: [x (sharq), y (shimol), h (balandlik)].
 */
import type { Building, Project } from '../core/doc';
import { area, centroid, frame, type XY } from '../core/geo';
import { bLevels } from '../core/levels';
import type { Derived } from '../core/derive';
import { landscapeCached } from '../core/landscape';
import { profileById, profileWidth } from '../core/profiles';
import { roofFloors, roofParts, roofRise, shapeOf } from '../core/roof';
import { useDef } from '../core/uses';
import { clear, kesimOraliq, rakurslar, rakurslarQosh, type RkBld, type RkCam, type RkTree } from '../scene/rakurslar';
import { getLang, tf, tr } from '../i18n';
import type { Derazalar, Oyna } from './deraza';

export type Nuqta = [x: number, y: number, h: number];
export type JoyId = 'qush' | 'dron' | 'kocha' | 'detal' | 'kirish' | 'hovli' | 'balkon' | 'ichkari' | 'kesimp' | 'akso';
/** Old plan: kamera yonidagi balkon (faqat shu koʻrinish yaqinida chiziladi); y — poli, yerdan */
export interface Old { at: XY; n: XY; y: number; w: number; d: number; z0: number }
export interface Joy {
  id: JoyId; nom: string; /** yoʻlakdagi qisqa nom */ qisqa: string; matn: string;
  /** kamera */ p: Nuqta; /** qarash nuqtasi */ t: Nuqta;
  /** obyektiv, mm */ obj: number; /** ikki nuqtali perspektiva: tik chiziqlar tik qoladi */ ikki: boolean;
  /** telefon tik turganda kadrning qaysi qismi koʻrinadi: −1 chap, 1 oʻng */ tik: number;
  /** kamera shuncha metr uzoqlashganda render toʻliq eriydi */ yaqin: number;
  /** uchib chiqish yoʻnalishi (balkon va deraza oldidan — tashqariga) */ chiq?: Nuqta;
  /** qaysi deraza oldida: qavat, soat va fasl almashtiriladi */ oyna?: Oyna; old?: Old; /** bino kesimi: chiziq, shu joydagi yer sathi va eng baland kesilgan binoning tepasi, m */ kesim?: { a: XY; b: XY; yer: number; tepa: number };
  /** aksonometriya: markaz, kadrning yarim balandligi, uchib boriladigan yaqin masofa va loyihaning yarim eni bilan boʻyi, m */ akso?: { markaz: Nuqta; s: number; uz: number; en: number; boy: number };
}
/** Sahnadan keladigan qoʻshimcha maʼlumot (boʻlmasa — tekis yer, daraxtsiz) */
export interface Atrof { H?: (x: number, y: number) => number; daraxt?: RkTree[]; podyezd?: XY[]; quyosh?: number; /** hisobdan */ hovli?: { maysa: number; daraxt: number }; /** boʻlmasa, derazadan manzara koʻrinishi ham yoʻq */ deraza?: Derazalar }
/** Bino hajmi: rejasi, yer sathi, tepasi (tom bilan) — taqdimot kamerasi uchun toʻsiq */
export interface Hajm { id: string; r: XY[]; asos: number; tepa: number; tom?: QiyaTom }
/** Qiya tom: nechta qavat devor bilan (qolgani tom ichida), balandligi va uchburchaklari (har uchga x, y va devor tepasidan balandlik) */
export interface QiyaTom { f: number; h: number; uch: number[] }

const TARTIB: JoyId[] = ['qush', 'dron', 'kocha', 'detal', 'kirish', 'hovli', 'balkon', 'ichkari', 'kesimp', 'akso'];
const QISQA: Record<JoyId, string> = { qush: 'Qush parvozi', dron: 'Dron', kocha: 'Koʻcha', detal: 'Fasad', kirish: 'Kirish', hovli: 'Hovli', balkon: 'Balkon', ichkari: 'Deraza', kesimp: 'Kesim', akso: 'Raqamlar' };
const TIK: Record<JoyId, number> = { qush: 0, dron: -0.1, kocha: -0.35, detal: 0.2, kirish: 0.05, hovli: 0.2, balkon: -0.5, ichkari: 0, kesimp: 0.55, akso: 0 };
const YAQIN: Record<JoyId, number> = { qush: 95, dron: 60, kocha: 12, detal: 12, kirish: 7, hovli: 11, balkon: 5, ichkari: 4.4, kesimp: 24, akso: 1 };
/** aksonometriya qarashi: shimoli-gʻarbdan emas, janubi-gʻarbdan; Labdagi «Akso» koʻrinishi bilan bir xil burchak */
export const AKSO_YAW = Math.atan2(-1, 1), AKSO_PIT = -Math.atan2(1.15, Math.SQRT2);
/** aksonometriyaga uchib boriladigan eng yaqin masofa, m (soʻng kadr parallel proyeksiyaga tekislanadi); katta loyihada — kadrga mos uzoqroq */
const AKSO_YAQIN = 430;
export const KADR = 16 / 9;

/** Son: butun qismida uchtadan oraliq, kasri vergul bilan (inglizchada — nuqta); .00 yozilmaydi */
const son = (v: number, d = 0): string => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString(getLang() === 'en' ? 'en-US' : 'ru-RU', { maximumFractionDigits: d });

/** Son birligidan ajralmaydi: «29,7 metr» qator oxirida ikkiga boʻlinmaydi */
export const yaxlit = (s: string): string => s.replace(/(\d) (?=[\p{L}%])/gu, '$1\u00a0');
/** Sanoq soʻzi faqat oʻzbekchada kerak («625 ta»): boshqa tilda sonning oʻzi */
const dona = (v: number): string => (getLang() === 'uz' ? tf('${n} ta', { n: son(v) }) : son(v));

/** Loyiha raqamlari — Labning oʻz hisobidan. Loyihada yoʻq narsa (nol) yozilmaydi */
export function raqamlar(d: Pick<Derived, 'siteHa' | 'apartments' | 'population' | 'yardGreen' | 'greenShareTotal' | 'jobs'>): { nom: string; son: string }[] {
  const l: [number, string, string][] = [
    [d.siteHa, tr('Maydon'), tf('${n} gektar', { n: son(d.siteHa, d.siteHa < 1 ? 2 : 1) })], [d.apartments, tr('Xonadonlar'), dona(d.apartments)], [d.population, tr('Aholi'), tf('${n} kishi', { n: son(d.population) })],
    [d.yardGreen, tr('Maysa'), `${son(d.yardGreen)} m²`], [d.greenShareTotal * 100, tr('Yashillik'), `${son(d.greenShareTotal * 100)} %`], [d.jobs, tr('Ish oʻrinlari'), dona(d.jobs)]];
  return l.filter(([v]) => v >= 0.005).map(([, nom, q]) => ({ nom, son: q }));
}

export function qiyaTom(r: XY[], b: Building, fh: number): QiyaTom | null {
  const tur = shapeOf(b.roof), rf = roofFloors(b), l = tur === 'tekis' ? null : roofParts(r, tur, roofRise(rf, fh, tur) || undefined, tur === 'mansard' && b.mStyle === 'zamonaviy');
  return l && { f: b.floors - rf, h: Math.max(0, ...l.map(q => q.h)), uch: l.flatMap(q => q.tris) };
}
export function hajmlar(doc: Project, H: NonNullable<Atrof['H']> = () => 0): Hajm[] {
  const L = frame(doc.origin).toLocal;
  return doc.buildings.filter(b => b.floors > 0 && b.footprint.length > 2).map(b => {
    const r = b.footprint.map(L), g = Math.min(...r.map(p => H(p[0], p[1]))), tom = qiyaTom(r, b, doc.settings.floorHeight); return { id: b.id, r, asos: g, tepa: g + bLevels(doc.settings, b).at(tom?.f ?? b.floors) + (tom?.h ?? 0) };
  });
}

/** Eng yaqin ochiq joy: nuqta bino ichida yoki devorga d metrdan yaqin boʻlsa, aylana boʻylab uzoqlashib izlanadi */
function ochiqJoy(p: XY, B: RkBld[], d: number): XY | null {
  if (clear(p, B, d)) return p;
  for (let r = 2; r <= 60; r += 2) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, q: XY = [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r]; if (clear(q, B, d)) return q; }
  return null;
}

/** Deraza oldidagi koʻrinish: kamera devordan (balkon boʻlsa, undan ham) tashqarida, odam boʻyida. Yuqori qavatdan hovliga biroz pastga qaraydi. Xona chizilmaydi */
export function derazaJoyi(o: Oyna, D: Derazalar): Joy {
  const m = D.chet(o), [nx, ny] = o.n, x = o.p[0] + nx * m, y = o.p[1] + ny * m, h = o.p[2] + 1.6, past = Math.min(9, Math.max(0, (o.p[2] - D.H(x + nx * 8, y + ny * 8)) * 0.5)), q = D.qarshi(o), n = D.daraxt(o);
  const a = [tr('shimol'), tr('shimoli-sharq'), tr('sharq'), tr('janubi-sharq'), tr('janub'), tr('janubi-gʻarb'), tr('gʻarb'), tr('shimoli-gʻarb')][Math.round(Math.atan2(nx, ny) / Math.PI * 4 + 8) % 8];
  return {
    id: 'ichkari', qisqa: tr(QISQA.ichkari), nom: tf('${q}-qavatdan manzara', { q: o.qavat }), oyna: o,
    matn: [tf('Deraza ${a} qaragan.', { a: getLang() === 'uz' ? a + (a.endsWith('q') ? 'qa' : 'ga') : a }), q === null ? tr('Roʻparada toʻsadigan bino yoʻq.') : tf('Roʻparadagi binogacha ${m} metr.', { m: son(q) }), n > 0 && tf('Shu derazadan ${n} ta daraxt koʻrinadi.', { n: son(n) })].filter(Boolean).join(' '),
    p: [x, y, h], t: [x + nx * 30, y + ny * 30, h - past], obj: 23, ikki: true, tik: TIK.ichkari, yaqin: YAQIN.ichkari, chiq: [nx, ny, 0],
  };
}

export function joylar(doc: Project, m: Atrof = {}): Joy[] {
  const H = m.H ?? (() => 0), L = frame(doc.origin).toLocal, by = new Map(doc.buildings.map(b => [b.id, b])), hj = hajmlar(doc, H);
  if (!hj.length) return [];
  // rakurslar uchun balandliklar yerdan (relyefsiz) — yer sathi pastda qoʻshiladi
  const B: RkBld[] = hj.map(h => { const b = by.get(h.id)!; return { id: h.id, r: h.r, top: h.tepa - h.asos, c: centroid(h.r), grp: b.gen?.grp ?? '', floors: b.floors }; });
  const kochalar = doc.streets.map(s => ({ id: s.id, a: s.axis.map(L), w: profileWidth(profileById(s.profile)) }));
  const cam = new Map([...rakurslar(B, kochalar, m.quyosh, m.daraxt), ...rakurslarQosh(B, kochalar, m.quyosh, m.podyezd)].map(c => [c.id as string, c]));
  const turar = (b: RkBld | undefined) => !!b && useDef(by.get(b.id)!.use).res > 0;
  const uyi = (p: XY) => B.reduce((a, b) => { const d = Math.min(...b.r.map((q, i) => masofa(p, q, b.r[(i + 1) % b.r.length]))); return d < a.d ? { b, d } : a; }, { b: undefined as RkBld | undefined, d: Infinity }).b;
  const xs = B.flatMap(b => b.r.map(p => p[0])), ys = B.flatMap(b => b.r.map(p => p[1])), C: XY = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], gC = H(C[0], C[1]);
  const out: Joy[] = [];
  for (const id of TARTIB) {
    const c = cam.get(id); if (!c) continue;
    if (id === 'kocha' && !kochalar.length) continue;   // koʻchasi yoʻq loyihada koʻcha koʻrinishi ham yoʻq
    if (id === 'ichkari') {   // hovli tomondagi 3-qavat derazasi; u tom ichida yoki toʻsilgan boʻlsa — pastrogʻi, doʻkon ustidan boshlab
      const b = uyi(c.fg!.at); if (!m.deraza || !turar(b)) continue; const { floors, nonRes: nr = 0, z0 = 0 } = by.get(b!.id)!;
      for (let f = Math.min(floors, Math.max(3, nr + 1)), o: Oyna | null = null; f > nr && !o; f--) if ((o = m.deraza.manzarali(b!.id, z0 + f, c.fg!.at, c.fg!.n))) out.push(derazaJoyi(o, m.deraza));
      continue;
    }
    const j: Joy = { id, qisqa: tr(QISQA[id]), nom: '', matn: '', p: [c.pos[0], c.pos[2], c.pos[1]], t: [c.tgt[0], c.tgt[2], c.tgt[1]], obj: c.lens, ikki: c.two, tik: TIK[id], yaqin: YAQIN[id] };
    if (c.fg) {   // balkon: qavati yetarli turar joy binosida
      const b = uyi(c.fg.at); if (!turar(b) || b!.floors < 3) continue;
      const g = hj.find(h => h.id === b!.id)!.asos; j.p[2] += g; j.t[2] += g;
      j.old = { at: c.fg.at, n: c.fg.n, y: c.fg.y + g, w: c.fg.w, d: c.fg.d, z0: c.fg.z0 }; j.chiq = [c.fg.n[0], c.fg.n[1], 0.35];
    } else if (id === 'kesimp') kesimJoyi(j, c, B, hj, H);
    else if (id === 'akso') {
      const q = aksoKadr(hj, [C[0], C[1], gC]), uz = Math.max(AKSO_YAQIN, q.s * 3), k = Math.cos(AKSO_PIT) * uz; j.akso = { markaz: [C[0], C[1], gC], ...q, uz };
      j.t = [C[0], C[1], gC]; j.p = [C[0] + Math.sin(AKSO_YAW) * k, C[1] - Math.cos(AKSO_YAW) * k, gC - Math.sin(AKSO_PIT) * uz];
    } else if (id === 'qush' || id === 'dron') { j.p[2] = Math.max(j.p[2], ...B.map(b => b.top + 25)) + gC; j.t[2] += gC; }
    else {   // yerdagi kameralar: bino ichiga tushgan boʻlsa — eng yaqin ochiq joyga, koʻz shu yerdan 1,6 m
      const q = ochiqJoy([j.p[0], j.p[1]], B, id === 'kirish' ? 1.2 : 2.5); if (!q) continue;
      j.t = [j.t[0] + q[0] - j.p[0], j.t[1] + q[1] - j.p[1], j.t[2] + H(j.t[0], j.t[1])]; j.p = [q[0], q[1], c.pos[1] + H(q[0], q[1])];
    }
    [j.nom, j.matn] = matn(id, c, j); out.push(j);
  }
  return out;

  function matn(id: Exclude<JoyId, 'ichkari'>, c: RkCam, j: Joy): [string, string] {
    const gap = (...l: (string | false | undefined)[]) => l.filter(Boolean).join(' '), qav = doc.buildings.filter(b => b.floors > 0), bor = (u: string) => qav.some(b => b.use === u);
    const guruh = new Set(B.map(b => b.grp).filter(Boolean)).size;
    switch (id) {
      case 'qush': {
        const f = qav.map(b => b.floors), a = Math.min(...f), z = Math.max(...f), ga = doc.site ? son(area(doc.site.rings[0].map(L)) / 1e4, 1) : '', o = { ga, n: son(qav.length), a, z };
        return [tr('Butun loyiha'), gap(qav.length === 1 ? ga ? tf('${ga} gektar yerda ${a} qavatli bitta bino.', o) : tf('${a} qavatli bitta bino.', o)
          : ga ? a === z ? tf('${ga} gektar yerda ${n} ta bino, hammasi ${a} qavatli.', o) : tf('${ga} gektar yerda ${n} ta bino: ${a} qavatdan ${z} qavatgacha.', o)
          : a === z ? tf('${n} ta bino, hammasi ${a} qavatli.', o) : tf('${n} ta bino: ${a} qavatdan ${z} qavatgacha.', o),
          bor('mtm') && bor('maktab') ? tr('Bogʻcha va maktab ham shu yerda.') : bor('mtm') ? tr('Bogʻcha ham shu yerda.') : bor('maktab') ? tr('Maktab ham shu yerda.') : '')];
      }
      case 'dron': return [guruh > 1 ? tr('Dahalar va hovlilar') : tr('Binolar va hovli'), gap(kochalar.length ? tr('Binolar, koʻchalar va hovlilar yuqoridan bir qarashda.') : tr('Binolar va hovlilar yuqoridan bir qarashda.'),
        !!m.hovli && m.hovli.maysa > 0 && m.hovli.daraxt > 0 && tf('Hovlilarda ${m} m² maysa va ${d} ta daraxt bor.', { m: son(m.hovli.maysa), d: son(m.hovli.daraxt) }))];
      case 'kocha': {
        const s = kochalar.map((k, i) => ({ k, i })).sort((p, q) => uzun(q.k.a) - uzun(p.k.a) || p.i - q.i)[0], P = profileById(doc.streets[s.i].profile).parts, tur = (k: string) => P.filter(x => x.k === k).map(x => x.w), T = tur('trotuar'), Y = tur('yashil');
        const teng = (l: number[]) => l.length === 2 && l[0] === l[1], a = T[0] != null ? son(T[0], 2) : '';
        const dokon = qav.some(b => (b.nonRes ?? 0) > 0 && useDef(b.use).res > 0 && b.footprint.map(L).some(p => s.k.a.some((q, i) => i > 0 && masofa(p, s.k.a[i - 1], q) < s.k.w / 2 + 12)));
        return [tf('${w} metrli koʻcha', { w: son(s.k.w, 1) }), gap(
          teng(T) && teng(Y) ? tf('Ikki tomonda ${a} metrdan trotuar va ${b} metrdan daraxt chizigʻi.', { a, b: son(Y[0], 2) }) : teng(T) ? tf('Ikki tomonda ${a} metrdan trotuar.', { a })
            : T.length === 2 ? tf('Trotuarlar kengligi ${a} va ${b} metr.', { a, b: son(T[1], 2) }) : tr('Koʻcha odam boʻyidan shunday koʻrinadi.'),
          tur('velo').length > 0 && tr('Velosiped yoʻlagi alohida.'), dokon && tr('Birinchi qavatlarda doʻkon va xizmatlar bor.'))];
      }
      case 'detal': {
        const l = B.slice().sort((p, q) => q.top - p.top), o = { h: son(l[0].top, 1) };
        return [tf('${n} qavatli bino', { n: l[0].floors }), l[1] && l[0].top - l[1].top < 0.1 ? tf('Loyihadagi eng baland binolardan biri: ${h} metr.', o) : tf('Loyihadagi eng baland bino: ${h} metr.', o)];
      }
      case 'kirish': return [turar(uyi([j.t[0], j.t[1]])) ? tr('Uyga kirish') : tr('Binoga kirish'), m.podyezd?.length ? tf('Loyihada ${n} ta kirish eshigi bor, hammasi hovli tomonda.', { n: son(m.podyezd.length) }) : tr('Bino yonidan, odam boʻyidan koʻrinish.')];
      case 'hovli': {
        const t = new Set((landscapeCached(doc) ?? []).flatMap(y => y.play).filter(q => { const o = centroid(q.ring); return Math.hypot(o[0] - j.p[0], o[1] - j.p[1]) < 60; }).map(q => q.kind as string));
        const l = [t.has('bolalar') && tr('bolalar maydonchasi'), t.has('sport') && tr('sport maydonchasi'), t.has('kattalar') && tr('dam olish joyi')].filter(Boolean);
        return [tr('Hovli'), l.length ? tf('Shu hovlida bor: ${l}.', { l: l.join(', ') }) : tr('Binolar orasidagi hovli, odam boʻyidan koʻrinish.')];
      }
      case 'balkon': return [tf('${q}-qavatdagi balkon', { q: Math.min(uyi(c.fg!.at)!.floors, 5) }), tr('Balkondan hovli va roʻparadagi binolar koʻrinadi.')];
      case 'kesimp': {
        const o = kesimOraliq(c.cut!.a, c.cut!.b, B), chap = Math.max(...o.filter(x => x.s1 < 600).map(x => x.s1)), ong = Math.min(...o.filter(x => x.s0 > 600).map(x => x.s0)), en = ong - chap;
        return [tr('Bino kesimda'), gap(tr('Qavatlar, hovli va yer sathi bir qarashda.'), en > 5 && en < 200 && tf('Kesim joyida binolar orasi ${m} metr.', { m: son(en) }))];
      }
      case 'akso': return [tr('Loyiha raqamlarda'), tr('Maydon, xonadonlar, aholi va yashil joylar bir sahifada.')];
    }
  }
}

const uzun = (a: XY[]): number => Math.hypot(a[a.length - 1][0] - a[0][0], a[a.length - 1][1] - a[0][1]);
function masofa(p: XY, a: XY, b: XY): number { const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t); }

/** Kesim kamerasi: turgan joyida boshqa bino boʻlsa — oʻsha oʻqda yaqinroq yoki uzoqroq ochiq joy, kadr eni obyektiv bilan saqlanadi */
function kesimJoyi(j: Joy, c: RkCam, B: RkBld[], hj: Hajm[], H: NonNullable<Atrof['H']>): void {
  const { a, b } = c.cut!, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, o = kesimOraliq(a, b, B).filter(x => Math.abs((x.s0 + x.s1) / 2 - L / 2) < 90), g = H(j.t[0], j.t[1]); let yer = g;
  for (let s = Math.min(...o.map(x => x.s0)); s <= Math.max(...o.map(x => x.s1)); s += 5) yer = Math.min(yer, H(a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L));   // qiya yerda — kadrdagi eng past joy
  j.p[2] += g; j.t[2] += g; j.kesim = { a, b, yer, tepa: Math.max(...o.map(x => hj[x.i].tepa), g + 6) };
  const dx = j.p[0] - j.t[0], dy = j.p[1] - j.t[1], boy = (k: number) => hj.every((h, i) => h.tepa < j.p[2] || clear([j.t[0] + dx * k, j.t[1] + dy * k], [B[i]], 1.5));
  for (const k of [1, 0.9, 1.1, 0.8, 1.2, 0.7, 1.35, 0.6, 1.5, 0.5, 1.7, 2, 2.4]) if (boy(k)) { j.p = [j.t[0] + dx * k, j.t[1] + dy * k, j.p[2]]; j.obj = c.lens * k; return; }
  j.p[2] = Math.max(...hj.map(h => h.tepa)) + 4;   // atrof toʻla — tomlar ustidan
}

/** Kesim kamerasidan kesim chizigʻigacha masofa, m */
export const kesimUzoq = (j: Joy): number => { const { a, b } = j.kesim!, x = b[0] - a[0], y = b[1] - a[1]; return Math.abs((j.p[0] - a[0]) * y - (j.p[1] - a[1]) * x) / (Math.hypot(x, y) || 1); };

/** Aksonometriya kadri: s — hamma bino sigʻadigan yarim balandlik; en, boy — loyihaning oʻzi, ozgina hoshiya bilan */
function aksoKadr(hj: Hajm[], m: Nuqta): { s: number; en: number; boy: number } {
  const cy = Math.cos(AKSO_YAW), sy = Math.sin(AKSO_YAW), cp = Math.cos(AKSO_PIT), sp = Math.sin(AKSO_PIT); let e = 0, b = 0;
  for (const h of hj) for (const p of h.r) for (const z of [h.asos, h.tepa]) {
    const x = p[0] - m[0], y = p[1] - m[1], old = -sy * x + cy * y; e = Math.max(e, Math.abs(cy * x + sy * y)); b = Math.max(b, Math.abs((z - m[2]) * cp - old * sp));
  }
  return { s: Math.max(b, e / KADR, 12) * 1.12, en: e * 1.06, boy: b * 1.06 };
}
