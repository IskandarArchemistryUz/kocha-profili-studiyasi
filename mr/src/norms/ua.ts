/**
 * 17.12.2026 — PROTOTIP: Ukraina meʼyorlar toʻplami (UA). Birinchi toʻplam: ДБН Б.2.2-12:2019 «Планування та забудова територій»
 * (Зміна № 1 bilan, aktuallashtirilgan tahrir, e-construction.gov.ua). Qiymatlar matndan soʻzma-soʻz olingan
 * (UA_DBN_B.2.2-12_Planuvannya_zabudova_terytoriy_2019_aktualizovanyy_Zm1.pdf).
 * Darajalar — norms/sets UA_LEVEL: majburiy / tavsiya / tekshirilmagan.
 * Bu fayldagi hech bir natija Oʻzbekiston hujjatiga tayanmaydi (sinov: tests/unit/ua_normalar.test.ts).
 */
import type { Derived } from '../core/derive';
import type { Project } from '../core/doc';
import { frame, type XY } from '../core/geo';
import { facadeShape, facingGap, uaFacadeGap } from '../core/uafacade';
import { endStates } from '../core/ends';
import { withPN } from '../core/plannorm';
import { profileById, profileWidth } from '../core/profiles';
import { dbnStreet } from './sets';
import { capCol, CAP_COL_NAME, ringDist, UA106 } from '../core/mlpark';
import { limitChecks } from '../core/limitcheck';
import { isActive, limitZones } from '../core/limits';
import { useDef } from '../core/uses';
import { computePlan, pointIn } from '../core/plan';
import { UA_PLAY_NORM } from '../core/landscape';
import { homeIds, rowGroups } from '../core/lowhome';
import { bLevels } from '../core/levels';
import { checkBlock, heightLimit, jointOpt, lenLimit, SYS_UA, UA_SEIS_SRC } from '../core/seysmik';
import { closestSeg, needSeg, type Result, type Rule, type Source } from './rules';
import { deadEnds } from '../core/streetends';
import { seisBall, uaSeis, uaSeisText, UA_SEIS_OUT } from '../core/uaseysmik';
import { uaEvNeed, uaShelterNeed } from '../core/uacd';
import { UA_GREEN_PP, uaGreenPP } from '../core/uanum';
import { uaGreenNeed, UA_ZONES } from '../core/uazona';
import { UA_ZONE_RATE } from '../core/parking';

const DBN = 'ДБН Б.2.2-12:2019';
const ED = '2019, Зміна № 1 (актуалізована редакція)';
const src = (clause: string): Source => ({ doc: DBN, clause, edition: ED, verified: true });
const nm = (v: number, dg = 1) => (Math.round(v * 10 ** dg) / 10 ** dg).toString().replace('.', ',');

/** Табл. 6.2 — забудованість земельної ділянки, %, поверховість бoʻyicha (3 поверхи без мансарди … 16 і вище) */
export const UA_COVER_62: readonly [number, number][] = [[3, 50], [5, 45], [8, 40], [10, 35], [15, 30], [Infinity, 25]];
export const uaCoverMax = (floors: number): number => UA_COVER_62.find(([f]) => floors <= f)![1];
/** Табл. 15.2 (чисельник — житлові, громадські будинки, гаражі, п. 15.2.2) — протипожежні відстані, m: qator va ustun — ступінь I–II / III / IIIа–V */
export const UA_FIRE_152: readonly (readonly [number, number, number])[] = [[6, 8, 10], [8, 8, 10], [10, 10, 15]];
/** Прим. 3: derazasiz devorlar orasida −20 % (IIIа–V darajadan tashqari) */
const UA_FIRE_BLIND = 0.8;
/** settings.fireLow tugmalari (0, 1, 2) — shu jadvalning ustun nomlari: III daraja «I–III» ustuniga (6 m) qoʻshilmaydi, unga 8 m kerak */
export const UA_FIRE_CLS = ['I, II', 'III', 'IIIа–V'] as const;
/** Past uylar sinfi — jadval qatori (settings.fireLow: 0 — I–II, 1 — III, 2+ — IIIа–V); tanlanmagan boʻlsa I–II */
const uaFireCls = (doc: Pick<Project, 'settings'>): 0 | 1 | 2 => Math.min(2, Math.max(0, doc.settings.fireLow ?? 0)) as 0 | 1 | 2;
/** Bir xil darajali past uylar orasi, m. Generator ShNQ qiymati oʻrniga shuni oladi */
export const uaLowFire = (doc: Pick<Project, 'settings'>): number => { const c = uaFireCls(doc); return UA_FIRE_152[c][c]; };
/** п. 6.1.18, 6.1.26 — між фасадами з вікнами: 2–3 поверхи — 15 m, 4 поверхи і більше — 20 m (побутовий розрив; 4 qavat — 6.1.26 va 6.1.16.2: kattasi) */
export { uaFacadeGap };
/** Табл. 10.5 — постійні місця на квартиру (2+ кімнати): центральна 1,00 / серединна 0,80 / периферійна 0,50; гостьові 0,15 */
export const UA_PARK = { central: 1.0, middle: 0.8, periphery: 0.5, guest: 0.15 } as const;
/** Табл. 6.4 — майданчики, m²/особу: дитячі 0,7; відпочинку дорослих 0,2 (п. 6.1.36: садибна забудова — до −30 %); фізкультура 2,0/0,2 */
export const UA_PLAY = { kids: UA_PLAY_NORM.bolalar, adults: UA_PLAY_NORM.kattalar, sport: UA_PLAY_NORM.sport, sportMin: UA_PLAY_NORM.sportMin } as const;

const live = (doc: Project) => doc.buildings.filter(b => b.floors > 0);
/** Yakka yoki bloklangan past uy (≤ 3 qavat) */
const uaLow = (doc: Project, b: Project['buildings'][number]): boolean => b.floors <= 3 && (b.use === 'yakka' || homeIds(doc).has(b.id));
function pairs(doc: Project, near: number): { a: string; b: string; d: number; seg: [XY, XY] }[] {
  const touch: [number, number][] = [], idx: [number, number][] = [];
  const fr = frame(doc.origin), bs = live(doc), loc = bs.map(b => b.footprint.map(fr.toLocal)), out: { a: string; b: string; d: number; seg: [XY, XY] }[] = [];
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const sg = closestSeg(loc[i], loc[j]), d = Math.hypot(sg[1][0] - sg[0][0], sg[1][1] - sg[0][1]);
    if (d < 0.5) touch.push([i, j]);
    if (d < 0.5 || d > near) continue;   // tutash (bloklangan uylar, bitta bino boʻlaklari) — oraliq yoʻq
    out.push({ a: bs[i].id, b: bs[j].id, d, seg: sg }); idx.push([i, j]);
  }
  // 21.12: bitta qatordagi bloklangan uylar — bitta bino: 1- va 3-uy orasida 2-uy turadi, yongʻin va maishiy oraliq oʻlchanmaydi
  // (faqat past uylar; koʻp qavatli seksiyalar uchun hisob avvalgidek)
  if (!touch.length) return out;
  const g = rowGroups(bs.length, touch.filter(([i, j]) => uaLow(doc, bs[i]) && uaLow(doc, bs[j])));
  // faqat ikki uy markazlari orasini shu qatordagi boshqa uylar toʻsib tursa: hovli atrofidagi (П shaklidagi) qatorning qarama-qarshi uchlari tekshiriladi
  const cen = loc.map(r => [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length] as XY);
  const by = (i: number, j: number) => { let free = 0, n = 0; for (let t = 0.02; t < 1; t += 0.02) { const p: XY = [cen[i][0] + (cen[j][0] - cen[i][0]) * t, cen[i][1] + (cen[j][1] - cen[i][1]) * t]; if (pointIn(p, [loc[i]]) || pointIn(p, [loc[j]])) continue; n++; if (!bs.some((_, m) => m !== i && m !== j && g[m] === g[i] && pointIn(p, [loc[m]]))) free++; } return n > 0 && free / n < 0.5; };
  return out.filter((_, k) => g[idx[k][0]] !== g[idx[k][1]] || !by(idx[k][0], idx[k][1]));
}

export const UA_RULES: Rule[] = [
  {
    id: 'ua-cover-62', title: 'Uchastka qurilish zichligi (DBN)', source: src('табл. 6.2, п. 6.1.12'),
    evaluate(d, doc) {
      const bs = live(doc); if (!bs.length || d.siteHa <= 0) return { status: 'na', unit: '%', note: 'Uchastka yoki binolar yoʻq.' };
      // 6.2-jadval, 1-izoh: har xil qavatli binolarda oʻrtacha qavatlilik
      const f = d.avgFloors > 0 ? d.avgFloors : bs.reduce((m, b) => m + b.floors, 0) / bs.length, lim = uaCoverMax(Math.round(f * 100) / 100), v = d.gsi * 100;
      return { status: v <= lim + 0.05 ? 'pass' : 'fail', value: v, digits: 1, unit: '%', limit: `≤ ${lim}`, delta: v > lim ? (v / lim - 1) * 100 : undefined,
        note: `Oʻrtacha ${nm(f)} qavat → ${lim} % (6.2-jadval, 1-izoh). Tarixiy hududni rekonstruksiya qilish va yangi kvartal tipidagi qurilishda jadval qoʻllanmaydi (jadval izohi); stilobat bilan jami ≤ 70 % (3-izoh).` };
    },
  },
  {
    id: 'ua-redline-6117', title: 'Qizil chiziqdan chekinish (DBN)', source: src('п. 6.1.17'),
    evaluate(_d, doc) {
      const fr = frame(doc.origin), bs = live(doc).filter(b => !uaLow(doc, b) && (b.z0 ?? 0) === 0);
      if (!doc.streets.length) return { status: 'na', unit: 'm', limit: '≥ 3 / 6', note: 'Loyiha koʻchalari yoʻq — qizil chiziq maʼlum emas.' };
      if (!bs.length) return { status: 'na', unit: 'm', limit: '≥ 3 / 6', note: 'Koʻp kvartirali uylar yoʻq — 6.1.17 yakka va bloklangan uylarga tegishli emas.' };
      const st = doc.streets.map(s => { const p = profileById(s.profile); return { ax: s.axis.map(fr.toLocal), hw: profileWidth(p) / 2, need: dbnStreet(/magistral/.test(p.cat ?? '')) }; });
      const bad: { id: string; seg: [XY, XY]; need: number }[] = [];
      for (const b of bs) { const r = b.footprint.map(fr.toLocal); let w: { seg: [XY, XY]; need: number } | null = null, ws = 0.3;
        for (const s of st) { const sg = closestSeg(r, s.ax.length > 1 ? [...s.ax, ...[...s.ax].reverse().slice(1, -1)] : s.ax), l = Math.hypot(sg[1][0] - sg[0][0], sg[1][1] - sg[0][1]), lack = s.need - (l - s.hw);
          if (lack > ws) { const k = l > 1e-6 ? (l - s.hw) / l : 0; ws = lack; w = { seg: [sg[0], [sg[0][0] + (sg[1][0] - sg[0][0]) * k, sg[0][1] + (sg[1][1] - sg[0][1]) * k]], need: s.need }; } }
        if (w) bad.push({ id: b.id, ...w }); }
      return { status: bad.length ? 'fail' : 'pass', value: bad.length, unit: `/ ${bs.length} bino`, limit: '≥ 3 / 6 m',
        ...(bad.length ? { where: { bids: bad.map(x => x.id), segs: bad.map(x => x.seg), need: { segs: bad.map(x => needSeg(x.seg[1], x.seg[0], x.need)) } } } : {}),
        note: 'Koʻp kvartirali uy: turar joy koʻchasidan 3 m, magistral koʻchadan 6 m (6.1.17). Koʻcha toifasi profilidan olinadi.' };
    },
  },
  {
    id: 'ua-green-82', title: 'Koʻkalamzorlashtirish (DBN)', source: src('табл. 8.2'),
    evaluate(d) {
      if (d.greenBase <= 0) return { status: 'na', unit: '%', limit: '≥ 25' };
      const v = d.greenShareTotal * 100;
      return { status: v >= 24.95 ? 'pass' : 'fail', value: v, digits: 1, unit: '%', limit: '≥ 25', delta: v < 25 ? (v / 25 - 1) * 100 : undefined,
        note: 'Mikrorayon (turar joy hududi) — kamida 25 % (8.2-jadval).' };
    },
  },
  {
    // 22.12 (egasi, DBN 2-toʻplam): talab fizik-geografik zonaga bogʻliq (п. 8.1.3, додаток А)
    id: 'ua-green-81', title: 'Koʻkalamzor, kishi boshiga (DBN)', source: src('табл. 8.1; п. 6.1.5; дод. А'),
    evaluate(d, doc) {
      const { zone, need, near } = uaGreenNeed(doc.origin), o = { unit: 'm²/kishi', limit: `≥ ${need}` };
      if (d.population <= 0) return { status: 'na', ...o, note: 'Aholi yoʻq.' };
      // 6 m² dan kam — har qanday joyda mos emas (6.1.5); zona talabidan kam — aholi punkti kattaligi va zona chizigʻiga bogʻliq
      const v = uaGreenPP(d), low = v < UA_GREEN_PP - 0.05, ok = v >= need - 0.05;
      const note = !zone ? ['Uchastka Ukraina zonalari xaritasidan tashqarida: umumiy talab 6 m² (6.1.5).'] : [
        `${zone}-zona (${UA_ZONES[zone].name}): turar joy tumani va mikrorayonda kishiga kamida ${UA_ZONES[zone].green} m² koʻkalamzor (8.1-jadval).`,
        ...(near ? [`10 km ichida ${near}-zona chizigʻi bor (talab ${UA_ZONES[near].green} m²): kattasi olindi, zonani DBN ning A ilovasi xaritasidan aniqlang.`] : []),
        ...(!ok && !low ? ['8.1-jadval aholisi 10 ming va undan koʻp aholi punktlariga tegishli, kichigida 6 m² yetadi (6.1.5).'] : [])];
      return { status: ok ? 'pass' : low ? 'fail' : 'review', value: v, digits: 1, ...o, delta: ok ? undefined : (v / need - 1) * 100, note: note.join(' ') };
    },
  },
  {
    id: 'ua-play-64', title: 'Bolalar va kattalar maydonchalari (DBN)', source: src('табл. 6.4, п. 6.1.36'),
    evaluate(d, doc) {
      if (d.population <= 0) return { status: 'na', unit: 'm²', note: 'Aholi yoʻq.' };
      // 6.1.36: −30 % faqat yakka va bloklangan uylar hududida va faqat bolalar maydonchasiga
      const need = d.population * (UA_PLAY.kids + UA_PLAY.adults), low = live(doc).length > 0 && live(doc).every(b => uaLow(doc, b));
      const least = low ? d.population * (UA_PLAY.kids * 0.7 + UA_PLAY.adults) : need;
      const got = d.playGot - d.playSport;   // sport maydonchasi bu talabni yopmaydi — ua-sport-64
      return { status: got >= need - 0.5 ? 'pass' : got >= least - 0.5 ? 'review' : 'fail', value: got, unit: 'm²', limit: `${Math.round(need)} (0,9 m²/kishi)`,
        note: `Bolalar 0,7 + kattalar 0,2 m²/kishi (6.4-jadval). ${low ? `Yakka va bloklangan uylarda bolalar qismini 30 % gacha kamaytirish mumkin (6.1.36) — ${Math.round(least)} m² dan kam boʻlsa «mos emas».` : 'Kamaytirish (6.1.36) faqat yakka va bloklangan uylar hududida.'}` };
    },
  },
  {
    id: 'ua-sport-64', title: 'Jismoniy tarbiya maydonchalari (DBN)', source: src('табл. 6.4, п. 6.1.36'),
    evaluate(d) {
      if (d.population <= 0) return { status: 'na', unit: 'm²', note: 'Aholi yoʻq.' };
      const need = d.population * UA_PLAY.sport, least = d.population * UA_PLAY.sportMin, got = d.playSport;
      return { status: got >= need - 0.5 ? 'pass' : got >= least - 0.5 ? 'review' : 'fail', value: got, unit: 'm²', limit: `${Math.round(need)} (2,0 m²/kishi)`,
        note: `Jismoniy tarbiya 2,0 m²/kishi (6.4-jadval). 0,2 m²/kishi (${Math.round(least)} m²) — faqat mavzega xizmat qiladigan, sport maydonchali koʻkalamzor zona bor va cheklangan foydalanishdagi koʻkalamzor 6 m²/kishi boʻlsa.` };
    },
  },
  {
    id: 'ua-fire-152', title: 'Binolar orasidagi yongʻin masofasi (DBN)', source: src('табл. 15.2'),
    evaluate(_d, doc) {
      // 22.12 (egasi, DBN 2-toʻplam): daraja — sozlamadan (past uylar); koʻp qavatli binolar I–II deb olinadi
      const bs = live(doc), low = new Set(bs.filter(b => uaLow(doc, b)).map(b => b.id)), c = uaFireCls(doc), cls = (id: string) => low.has(id) ? c : 0;
      const lim = (ns: number[]) => `≥ ${[...new Set(ns)].sort((a, b) => a - b).join(' / ')} m`, own = low.size ? UA_FIRE_152[c][c] : UA_FIRE_152[0][0];
      if (bs.length < 2) return { status: 'na', unit: 'juft', limit: lim([own]) };
      const ps = pairs(doc, 40).map(p => { const i = cls(p.a), j = cls(p.b); return { ...p, need: UA_FIRE_152[i][j], top: Math.max(i, j) }; }), bad = ps.filter(p => p.d < p.need - 0.05);
      // прим. 6: I–II orasida 6 m dan kam — baland bino devori yongʻinga qarshi boʻlsa; прим. 3: III darajada −20 %, IIIа–V da yengillik yoʻq
      const fail = bad.filter(p => p.top === 2 || (p.top === 1 && p.d < p.need * UA_FIRE_BLIND - 0.05)), soft = bad.filter(p => !fail.includes(p));
      const w = (fail.length ? fail : bad).reduce<typeof bad[number] | null>((a, x) => !a || x.need - x.d > a.need - a.d ? x : a, null);
      const note = ['15.2-jadval: I–II daraja — 6 m, III — 8 m, IIIа–V — 15 m (boshqa darajadagi bino bilan 10 m).',
        !low.size ? 'Binolarning olovbardoshlik darajasi loyihada yoʻq, I–II deb olindi (TEKSHIRILMAGAN).' : doc.settings.fireLow == null ? 'Past uylar darajasi tanlanmagan, I–II deb olindi (TEKSHIRILMAGAN).' : `Past uylar: ${UA_FIRE_CLS[c]} daraja (sozlamada).`,
        ...(low.size && low.size < bs.length ? ['Koʻp qavatli binolar I–II deb olindi.'] : []),
        ...(low.size ? ['Chordoqli tom qoplamasi yonuvchan boʻlsa yoki uy V darajali va ikki qavatli boʻlsa, masofa 20 % ortadi (примітка 5).'] : []),
        ...(soft.some(p => p.top === 0) ? ['I–II darajada 6 m dan yaqin joylashish faqat balandroq binoning devori yongʻinga qarshi devor boʻlsa mumkin (примітка 6).'] : []),
        ...(soft.some(p => p.top === 1) ? ['III darajada 6,4 m gacha yaqinlashish faqat derazasiz devorlar orasida mumkin (примітка 3).'] : []),
        ...(w ? [`Eng tor joy: ${nm(w.d)} m, talab ${w.need} m.`] : [])];
      return { status: fail.length ? 'fail' : bad.length ? 'review' : 'pass', value: bad.length, unit: 'juft', limit: lim(ps.length ? ps.map(p => p.need) : [own]), ...(bad.length ? { where: { bids: [...new Set(bad.flatMap(x => [x.a, x.b]))], segs: bad.map(x => x.seg) } } : {}), note: note.join(' ') };
    },
  },
  {
    id: 'ua-gap-6118', title: 'Derazali fasadlar orasidagi maishiy masofa (DBN)', source: src('п. 6.1.18, 6.1.26'),
    evaluate(_d, doc) {
      if (live(doc).length < 2) return { status: 'na', unit: 'juft', limit: '≥ 15 / 20 m' };
      // 6.1.26: faqat turar joyning bir-biriga qaragan, derazali qismlari.
      // Yongʻin tekshiruvi (15.2-jadval) derazasiz devorlarda ham alohida qoladi.
      const fr = frame(doc.origin), states = withPN('UA', () => endStates(doc));
      const homes = homeIds(doc);
      const candidates = live(doc).filter(b => useDef(b.use).res > 0 && b.nonRes < b.floors &&
        !homes.has(b.id) && b.use !== 'yakka' && b.gen?.kind !== 'stilobat' && b.gen?.kind !== 'arka');
      const facades = candidates.map(b => {
        const ring = b.footprint.map(fr.toLocal);
        const ends = states.get(b.id) ?? [];
        const windows = ring.map((_,k) => {
          const end = ends.find(e => e.k === k);
          if (b.ends?.[k]) return b.ends[k] === 'oynali';
          if (end) return end.win;
          return b.gen?.blind?.includes(k) ? false : undefined;
        });
        return { b, windows, shape: facadeShape(ring, windows.flatMap((win,k) => win === false ? [k] : [])) };
      });
      // Oraliqni toʻsib turgan noturar bino ham koʻrish chizigʻini uzadi.
      const ids = new Set(candidates.map(b => b.id));
      const shapes = facades.map(f => f.shape);
      for (const b of live(doc)) if (!ids.has(b.id) && b.gen?.kind !== 'stilobat' && b.gen?.kind !== 'arka')
        shapes.push(facadeShape(b.footprint.map(fr.toLocal)));
      const bad: { a: string; b: string; known: boolean; seg: [XY, XY]; need: number }[] = [];
      for (let i = 0; i < facades.length; i++) for (let j = i+1; j < facades.length; j++) {
        const a = facades[i], b = facades[j];
        const floors = Math.max(a.b.floors + (a.b.z0 ?? 0), b.b.floors + (b.b.z0 ?? 0));
        if (floors < 2) continue;
        const gap = facingGap(a.shape, b.shape, shapes, uaFacadeGap(floors));
        if (gap) bad.push({ a: a.b.id, b: b.b.id, seg: gap.seg, need: uaFacadeGap(floors), known: !!(a.windows[gap.i] && b.windows[gap.j]) });
      }
      return { status: bad.some(p => p.known) ? 'fail' : bad.length ? 'review' : 'pass', value: bad.length, unit: 'juft',
        limit: '≥ 15 / 20 m', ...(bad.length ? { where: { bids: [...new Set(bad.flatMap(x => [x.a, x.b]))],
          segs: bad.map(x => x.seg), need: { segs: bad.map(x => needSeg(x.seg[0], x.seg[1], x.need)) } } } : {}),
        note: 'Derazali fasadlar orasi 2–3 qavatda kamida 15 m, 4 va undan balandda 20 m. Qisqa tomonlar ham hisobga olinadi. Derazalar nomaʼlum boʻlsa, ularni tekshiring.' };
    },
  },
  {
    id: 'ua-park-105', title: 'Avtomobil joylari (DBN)', source: src('табл. 10.5, п. 10.8.1'),
    evaluate(d, doc) {
      if (d.apartments <= 0) return { status: 'na', unit: 'joy', note: 'Xonadonlar yoʻq.' };
      const need = d.parkingParts.kvartiralar ?? 0;   // core/parking: parkingNeedUA — bir xonali kvartira 0,5 koeffitsiyent bilan
      if (need <= 0) return { status: 'na', unit: 'joy', note: 'Yakka va bloklangan uylar — mashina oʻz uchastkasida.' };
      const z = doc.settings.uaZone;
      if (!z) return { status: 'review', value: d.parkingProv, unit: 'joy', limit: `≥ ${need}`,
        note: 'Xonadonga: markaziy zona 1,00 / oʻrta 0,80 / chekka 0,50 + mehmonlar 0,15 (10.5-jadval). Shahar zonasi tanlanmagan — talab «chekka» (eng kichik) boʻyicha; zonani bosh rejadan oling («Qoʻshimcha» → «Shahar zonasi»). Bir xonali kvartira — 0,5 koeffitsient.' };
      return { status: d.parkingProv >= need ? 'pass' : 'fail', value: d.parkingProv, unit: 'joy', limit: `≥ ${need}`,
        note: `Tanlangan zona: xonadonga ${nm(UA_ZONE_RATE[z], 2)} joy + mehmonlar 0,15 (10.5-jadval). Bir xonali kvartira — 0,5 koeffitsient.` };
    },
  },
  {
    id: 'ua-park-106', title: 'Avtoturargohdan binolargacha masofa (DBN)', source: src('табл. 10.6, п. 10.8.8'),
    evaluate(_d, doc) {
      const gs = doc.garages.filter(g => (g.kind === 'kop_qavatli' || g.kind === 'yer_usti') && !g.truck && g.spaces > 0);
      if (!gs.length) return { status: 'na', unit: 'ta', note: 'Yer usti yoki koʻp qavatli avtoturargoh yoʻq.' };
      const fr = frame(doc.origin), edu = computePlan(doc).blocks.filter(k => k.use === 'maktab' || k.use === 'mtm'), bids = new Set<string>(), txt: string[] = []; let bad = 0;
      for (const g of gs) {
        const c = capCol(g.spaces), own = g.kind === 'yer_usti' && g.stalls?.length ? g.stalls.map(q => q.map(fr.toLocal)) : [g.ring.map(fr.toLocal)];
        const dist = (o: XY[]) => own.reduce((m, q) => Math.min(m, ringDist(q, o)), Infinity);
        const test = (o: XY[], need: number, name: string, id?: string) => { const x = dist(o); if (x < need - 0.3) { bad++; if (id) bids.add(id); if (txt.length < 4) txt.push(`${name} ${nm(x)} m < ${need} m`); } };
        for (const b of doc.buildings) {
          if (b.floors <= 0 || b.use === 'avtoturargoh' || b.use === 'maktab' || b.use === 'mtm' || (g.kind === 'kop_qavatli' && b.gen?.grp === g.grp)) continue;
          const r = b.footprint.map(fr.toLocal);
          if (useDef(b.use).res <= 0) { test(r, UA106.pub[c], 'jamoat binosi', b.id); continue; }
          if (uaLow(doc, b)) continue;   // oʻz uchastkasidagi mashina joyi
          const bl = new Set((b.gen?.blind ?? []).filter(i => i >= 0 && i < r.length)), seg = (i: number): XY[] => [r[i], r[(i + 1) % r.length]];
          if (!bl.size) { test(r, UA106.win[c], 'turar uy', b.id); continue; }
          let w = Infinity, e = Infinity; r.forEach((_, i) => { const x = dist(seg(i)); if (bl.has(i)) e = Math.min(e, x); else w = Math.min(w, x); });
          if (w < UA106.win[c] - 0.3 || e < UA106.blind[c] - 0.3) { bad++; bids.add(b.id); if (txt.length < 4) txt.push(w < UA106.win[c] - 0.3 ? `turar uy ${nm(w)} m < ${UA106.win[c]} m` : `derazasiz torets ${nm(e)} m < ${UA106.blind[c]} m`); }
        }
        for (const k of edu) test(k.rings[0], UA106.school[c], 'maktab yoki bogʻcha hududi');
      }
      return { status: bad ? 'fail' : 'pass', value: bad, unit: 'ta', limit: '0', ...(bids.size ? { where: { bids: [...bids] } } : {}),
        note: `${txt.length ? `${txt.join('; ')}. ` : ''}Sigʻim: ${gs.map(g => `${g.spaces} joy (${CAP_COL_NAME[capCol(g.spaces)]})`).join(', ')}. Turar uy derazasigacha 10 / 15 / 25 / 35 / 50 m, derazasiz toretsgacha 10 / 10 / 15 / 25 / 35, jamoat binosigacha 10 / 10 / 15 / 25 / 25, maktab va bogʻcha hududigacha 15 / 25 / 25 / 50 m (sigʻim ≤ 10, 11–50, 51–100, 101–300, > 300).` };
    },
  },
  {
    id: 'ua-szz-510', title: 'Sanitariya himoya zonasi (ДСП 173-96)', source: { doc: 'ДСП 173-96', clause: 'п. 5.10, 5.12; дод. № 4–6', edition: '1996, 13.02.2026 tahriri', verified: true },
    evaluate(_d, doc) {
      const c = limitChecks(doc), zs = limitZones(doc).soft;
      if (!zs.length) return { status: 'na', unit: 'ta', note: 'Uchastkada sanitariya himoya zonasi yoʻq.' };
      const deny = c.szz.filter(x => x.verdict === 'deny'), rev = c.szz.filter(x => x.verdict === 'review'), sure = deny.filter(x => !x.guess);
      return { status: sure.length ? 'fail' : deny.length || rev.length ? 'review' : 'pass', value: deny.length, unit: 'bino', limit: '0', ...(deny.length ? { where: { bids: deny.map(x => x.bid) } } : {}),
        note: `Zona ichida: taqiqlangan funksiyada ${deny.length} ta bino (turar joy, mehmonxona, maktab, bogʻcha, shifoxona, sport, park), koʻrib chiqiladigani ${rev.length} ta. Kengliklar: ${[...new Set(zs.map(z => `${z.m} m`))].join(', ')}.` };
    },
  },
  {
    id: 'ua-water-88', title: 'Qirgʻoq himoya tasmasi va ELU zonasi', source: { doc: 'Водний кодекс України; постанова КМУ № 1455 (27.12.2022)', clause: 'ст. 88, 89; п. 7', edition: 'amaldagi tahrir', verified: true },
    evaluate(_d, doc) {
      const ls = (doc.limits ?? []).filter(l => isActive(l) && (l.kind === 'suv' || l.kind === 'elu'));
      if (!ls.length) return { status: 'na', unit: 'ta', note: 'Uchastkada suv obyekti yoki elektr liniyasi kiritilmagan.' };
      const c = limitChecks(doc), w = c.suv.filter(x => x.shore), e = c.elu, bids = [...new Set([...w, ...e].map(x => x.bid))];
      return { status: w.length || e.length ? 'fail' : 'pass', value: bids.length, unit: 'bino', limit: '0', ...(bids.length ? { where: { bids } } : {}),
        note: [`Himoya tasmasida (katta daryo va koʻl 100 m, oʻrta daryo 50 m, kichik 25 m; qiyalik 3° dan katta boʻlsa — ikki barobar) ${w.length} ta bino, elektr liniyasi zonasida ${e.length} ta bino.`,
          ...(ls.some(l => l.kind === 'suv' && (l.suv?.t ?? 'daryo') !== 'bezak' && (l.suv?.t ?? 'daryo') !== 'kanal' && l.slope == null && l.qir == null) ? ['Qirgʻoq qiyaligi kiritilmagan — tasma bir barobar olindi; qiyalikni syomkadan kiriting.'] : []),
          ...(ls.some(l => l.kind === 'elu') ? ['ELU muhofaza zonasi chetki simdan (КМУ № 1455): 1–20 kV — 10 m, 35 kV — 15 m, 110 kV — 20 m.'] : [])].join(' ') };
    },
  },
  {
    id: 'ua-density-66', title: 'Aholi zichligi: yakka va bloklangan uylar (DBN)', source: src('табл. 6.6 (рекомендовані)'),
    evaluate(d, doc) {
      const low = live(doc).filter(b => uaLow(doc, b));
      if (!low.length || d.siteHa <= 0) return { status: 'na', unit: 'kishi/ga', note: 'Yakka yoki bloklangan uylar yoʻq — jadval koʻp qavatli uylarga qoʻllanmaydi.' };
      const perHa = d.apartments / d.siteHa;
      return { status: 'review', value: d.density, unit: 'kishi/ga', limit: 'tavsiya', note: `Xonadon/ga: ${nm(perHa)}. Bloklangan uylar, uchastka 200 m² — 32–38 uchastka/ga, 3 kishilik oilada 109–112 kishi/ga; 300 m² — 24–27 / 78–80 (6.6-jadval, tavsiya).` };
    },
  },
  {
    id: 'ua-seis-a', title: 'Seysmik intensivlik (DBN)', source: { doc: UA_SEIS_SRC, clause: 'п. 6.1.1, 6.1.4, 7.2.6; дод. А', edition: '2025', verified: true },
    evaluate(_d, doc) {
      const q = uaSeis(doc.origin), { place: p, ball: a } = q, own = doc.settings.seismicSet === true, ball = own ? doc.settings.seismic : a, low = own && !!p && ball < p.a, v = { unit: 'ball', ...(ball >= 6 ? { value: ball } : {}) };
      if (q.out) return own ? { status: 'pass', ...v, note: UA_SEIS_OUT } : { status: 'review', unit: 'ball', note: uaSeisText(q) };
      if (!p) return own ? { status: 'pass', ...v, note: 'Ball qoʻlda kiritilgan: bu joy А.1-jadvalda yoʻq, ballni ЗСР-2004-А xaritasi boʻyicha tasdiqlang (А.2).' }
        : { status: 'review', ...v, note: uaSeisText(q) };
      return { status: low ? 'review' : 'pass', ...v, limit: seisBall(p.a), note: [uaSeisText(q),
        ...(low ? [`Qoʻlda ${seisBall(ball)} ball qoʻyilgan: xaritadagi ballni umumiy geologik qidiruv bilan kamaytirishga yoʻl qoʻyilmaydi (6.1.4).`] : []),
        ...(p.izoh === 2 ? ['Ball III toifa grunt uchun berilgan (**-izoh).'] : p.izoh === 3 ? ['Shahar gruntini hisobga olib 7 ball qabul qilinadi (***-izoh).'] : []),
        p.a ? 'Hisobda A xarita: u balandligi 73,5 m gacha uylarga tegishli, undan balandiga — B xarita (7.2.6).' : 'Seysmik cheklov yoʻq.'].join(' ') };
    },
  },
  {
    id: 'ua-seis-g1', title: 'Seysmik qavatlar soni (DBN)', source: { doc: UA_SEIS_SRC, clause: 'табл. Г.1, прим. 3', edition: '2025', verified: true },
    evaluate(_d, doc) {
      const sys = doc.settings.construct ?? 'monolit', ball = doc.settings.seismic, lim = heightLimit(sys, ball, 'UA'), def = SYS_UA[sys], bs = live(doc).filter(b => b.gen?.kind !== 'stilobat');
      if (!bs.length) return { status: 'na', unit: 'qavat', note: 'Binolar yoʻq.' };
      if (!lim) return { status: 'pass', value: 0, unit: `/ ${bs.length} bino`, limit: 'нс', note: ball < 6 ? `${def.name}, 6 balldan kam: qavatlar soni cheklanmagan.` : `${def.name}, ${ball} ball: qavatlar soni cheklanmagan («нс» — seysmik boʻlmagan hududdek, 1-izoh).` };
      const bad = bs.filter(b => lim.f == null || b.floors + (b.z0 ?? 0) > lim.f || bLevels(doc.settings, b).top > lim.h! + 0.05);
      return { status: bad.length ? 'fail' : 'pass', value: bad.length, unit: `/ ${bs.length} bino`, limit: lim.f == null ? '—' : `≤ ${lim.f} qavat, ${nm(lim.h!)} m`, ...(bad.length ? { where: { bids: bad.map(b => b.id) } } : {}),
        note: `${def.name} (${def.row}), ${ball} ball. Balandlik ≤ 3,3·n + 2,0 m (3-izoh).` };
    },
  },
  {
    id: 'ua-seis-len', title: 'Antiseysmik boʻlma uzunligi (DBN)', source: { doc: UA_SEIS_SRC, clause: 'п. Г.1.3', edition: '2025', verified: true },
    evaluate(_d, doc) {
      const sys = doc.settings.construct ?? 'monolit', ball = doc.settings.seismic, lim = lenLimit(sys, ball, 'UA'), bs = live(doc), fr = frame(doc.origin);
      if (!bs.length) return { status: 'na', unit: 'm', note: 'Binolar yoʻq.' };
      if (lim == null) return { status: 'na', unit: 'm', note: `${seisBall(ball)} ball: Г.1.3 uzunlikni 7 balldan boshlab cheklaydi.` };
      const bad = bs.filter(b => !checkBlock(b.footprint.map(fr.toLocal), sys, ball, !!b.joint, jointOpt(b, doc.buildings, fr.toLocal, sys), 'UA').lenOk);
      return { status: bad.length ? 'fail' : 'pass', value: bad.length, unit: `/ ${bs.length} bino`, limit: `≤ ${lim} m`, ...(bad.length ? { where: { bids: bad.map(b => b.id) }, fix: { id: 'seismic-joint' as const, label: 'Antiseysmik chok qoʻyish', hint: 'Uzun bino chok bilan boʻlmalarga ajratiladi (Г.1.3, Г.1.5).' } } : {}),
        note: 'Har bino bitta boʻlma deb olindi; «Antiseysmik chok» yoqilgan bino boʻlmalarga ajratib tekshiriladi.' };
    },
  },
  {
    id: 'ua-seis-6124', title: 'Yuqori seysmik hududda turar joy (DBN)', source: src('п. 6.1.24'),
    evaluate(_d, doc) {
      const ball = doc.settings.seismic, bs = live(doc).filter(b => b.nonRes < b.floors && (b.use === 'turar' || b.use === 'yakka'));
      if (!bs.length) return { status: 'na', unit: 'ball', note: 'Turar joy binolari yoʻq.' };
      const bad = ball >= 9;
      return { status: bad ? 'fail' : 'pass', ...(ball >= 6 ? { value: ball } : {}), unit: 'ball', limit: '< 9', ...(bad ? { where: { bids: bs.map(b => b.id) } } : {}), note: '9 va undan yuqori ballda turar joy qurilishiga yoʻl qoʻyilmaydi; 7–8 ballda 4 qavatdan baland uy — ДБН В.1.1-12 boʻyicha.' };
    },
  },
  {
    id: 'ua-ev-10834', title: 'Elektromobil quvvatlash joylari (DBN)', source: src('п. 10.8.34'),
    evaluate(d, doc) {
      if (d.parkingProv <= 0) return { status: 'na', unit: 'joy', note: 'Avtoturargoh joylari yoʻq.' };
      const need = uaEvNeed(d.parkingProv), ev = doc.settings.uaEv;
      if (ev == null) return { status: 'review', unit: 'joy', limit: `≥ ${need}`, note: `Joylarning kamida 10 % i elektromobil quvvatlash uchun (Зміна № 1, 01.01.2026 dan): ${d.parkingProv} joydan ${need} ta. Loyihadagi soni kiritilmagan («Qoʻshimcha» → «Elektromobil joylari»).` };
      return { status: ev >= need ? 'pass' : 'fail', value: ev, unit: 'joy', limit: `≥ ${need}`, note: `Joylarning kamida 10 % i elektromobil quvvatlash uchun (Зміна № 1, 01.01.2026 dan): ${d.parkingProv} joydan ${need} ta.` };
    },
  },
  {
    id: 'ua-shelter-618', title: 'Pana (укриття): sigʻimi va maydoni (DBN)', source: { doc: 'ДБН В.2.2-5:2023; Закон України № 3038-VI', clause: 'п. 6.18, 7.3.1, дод. Б; ст. 31 ч. 10', edition: '2023; Закон — 10.02.2026 tahriri', verified: true },
    evaluate(d, doc) {
      // 22.12 (egasi, DBN 2-toʻplam): «понад 50 фізичних осіб» — har bir uy boʻyicha, uchastkadagi jami aholi boʻyicha emas
      const { houses, big, n, m2 } = uaShelterNeed(d, doc), top = Math.max(0, ...houses.map(h => h.n));
      if (top <= 0) return { status: 'na', unit: 'm²', note: 'Koʻp kvartirali uylar yoʻq — yakka va bloklangan uylarga pana talabi qoʻyilmaydi (ст. 31 ч. 10).' };
      if (!big.length) return { status: 'na', unit: 'm²', note: houses.length > 1 ? `Koʻp kvartirali uylar: ${houses.length} ta, eng kattasida doimiy yashovchilar ${top} kishi (50 dan koʻp emas) — pana majburiy emas, chegara har bir uy boʻyicha (ст. 31 ч. 10).`
        : `Koʻp kvartirali uylarda doimiy yashovchilar ${top} kishi (50 dan koʻp emas) — pana majburiy emas (ст. 31 ч. 10).` };
      return { status: 'review', value: m2, unit: 'm²', limit: `≥ ${m2}`, where: { bids: big.flatMap(h => h.bids) },
        note: `Pana doimiy yashovchilarning 100 % ini sigʻdiradi: talab ${m2} m² (${n} × 0,6 m², asosiy xona, yoʻlaklarsiz).${houses.length > 1 ? ` 50 kishidan koʻp yashaydigan uylar: ${big.length} ta, qolgan koʻp kvartirali uylar: ${houses.length - big.length} ta (ularda talab yoʻq).` : ''} Joyi (yertoʻla, stilobat yoki avtoturargoh-pana) keyingi bosqichda; navbatlarga boʻlinsa, pana birinchi navbatda (п. 5.6).` };
    },
  },
  {
    id: 'ua-drive-6120', title: 'Proyezd qatnov qismining eni (DBN)', source: { doc: 'ДБН Б.2.2-12:2019; ДБН В.2.3-5:2018', clause: 'п. 6.1.20; табл. 5.1', edition: ED, verified: false },
    evaluate(_d, doc) {
      const rows = doc.streets.map(st => { const p = profileById(st.profile), q = p.parts.filter(x => x.k === 'qatnov'), w = q.reduce((t, x) => t + x.w, 0), lanes = q.reduce((t, x) => t + (x.lanes ?? 0), 0) || (w >= 4.5 ? 2 : 1); return { p, w, lanes }; })
        .filter(r => r.p.cat === 'otish' && r.w > 0);
      if (!rows.length) return { status: 'na', unit: 'm', note: 'Loyihada proyezd (kvartal ichi yoʻli) yoʻq.' };
      const st = (r: { w: number; lanes: number }) => { const [lo, hi] = r.lanes >= 2 ? [5.5, 6] : [3.5, 4]; return r.w < lo - 1e-6 ? 2 : r.w < hi - 1e-6 ? 1 : 0; };
      const worst = Math.max(...rows.map(st)), min = Math.min(...rows.map(r => r.w)), bad = rows.filter(r => st(r) === 2).length, mid = rows.filter(r => st(r) === 1).length;
      return { status: worst === 2 ? 'fail' : worst === 1 ? 'review' : 'pass', value: min, unit: 'm', limit: '≥ 5,5 / 6,0 m',
        note: `Ikki polosali proyezd: ≥ 5,5 m (Б.2.2-12, п. 6.1.20), ≥ 6,0 m (В.2.3-5, табл. 5.1); bir polosali: ≥ 3,5 / 4,0 m. Proyezdlar: ${rows.length}, tor: ${bad}, 6,0 m dan tor: ${mid}.` };
    },
  },
  {
    id: 'ua-deadend-1536', title: 'Berk proyezd: uzunligi va burilish maydonchasi (DBN)', source: { doc: DBN, clause: 'п. 15.3.6, 6.1.20', edition: ED, verified: false },
    evaluate(_d, doc) {
      const des = deadEnds(doc);
      if (!des.length) return { status: 'na', note: 'Loyiha koʻchalarida berk uch yoʻq.' };
      const long = des.filter(e => e.len > 150 + 1e-6), miss = des.filter(e => !e.has), tee = des.filter(e => e.has === 'T');
      const bad = [...new Set([...long, ...miss])], st = bad.length ? 'fail' : tee.length ? 'review' : 'pass';
      return { status: st, value: Math.round(Math.max(...des.map(e => e.len))), unit: 'm', limit: '≤ 150 m', ...(bad.length || tee.length ? { where: { pts: [...bad, ...tee].map(e => e.p) } } : {}),
        note: `Berk proyezd ≤ 150 m; oxirida halqa R ≥ 10 m (oʻq boʻyicha) yoki 12 × 12 m maydoncha (п. 15.3.6); T simon 12 × 4 m — faqat siqiq sharoitda (п. 6.1.20). Berk uchlar: ${des.length}, uzun: ${long.length}, maydonchasiz: ${miss.length}, T simon: ${tee.length}.` };
    },
  },
];

/** UA toʻplamidagi natijalar (Oʻzbekiston qoidalari oʻrniga) */
export function uaResults(d: Derived, doc: Project): Result[] {
  return UA_RULES.map(r => ({ id: r.id, title: r.title, source: r.source, ...r.evaluate(d, doc) }));
}
