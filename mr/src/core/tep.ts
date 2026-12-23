/**
 * Texnik-iqtisodiy koʻrsatkichlar (TEP) — yagona roʻyxat: PDF hisobot ham, Excel ham shundan.
 * Barcha qiymatlar derive.ts dan (aholi bitta formula bilan); bu yerda faqat tartib, nom va birlik.
 */
import type { Derived } from './derive';
import { bLevels } from './levels';
import type { Project } from './doc';
import { frame, area } from './geo';
import { projNorm } from './projnorm';
import { uaEvNeed, uaShelterArea, uaShelterPersons } from './uacd';
import { NOT_DBN, UA_SOC_SRC, uaGreenPP } from './uanum';
import { useDef } from './uses';
import type { CompResult } from './compensation';
import { PV2 } from './quyosh';

export interface TepRow { g: string; name: string; unit: string; v: number | string | null; note?: string }
export interface Demolition { gone: number; kept: number; foot: number; floorArea: number }

export function tepRows(d: Derived, doc: Project, demo?: Demolition | null, extra?: { apts?: number; aptOk?: number; svc?: { name: string; r: number; share: number }[]; comp?: CompResult; regime?: string; priceSource?: string }): TepRow[] {
  const s = doc.settings, ua = projNorm(doc) === 'UA', R: TepRow[] = [], add = (g: string, name: string, unit: string, v: TepRow['v'], note?: string) => R.push({ g, name, unit, v, ...(note ? { note } : {}) });
  add('Hudud', 'Uchastka maydoni', 'ga', d.siteHa);
  add('Hudud', 'Koʻchalar (qizil chiziqlar orasi)', 'm²', d.streetArea);
  add('Hudud', 'Kvartallar va parsellar', 'ta', d.blocks);
  for (const [u, a] of Object.entries(d.zoneArea).sort((x, y) => y[1] - x[1])) add('Hudud', `— ${useDef(u).name}`, 'm²', a);
  add('Qurilish', 'Binolar (seksiyalar) soni', 'ta', d.buildings);
  add('Qurilish', 'Qurilish dogʻi', 'm²', d.footprint);
  add('Qurilish', 'Qurilish zichligi (GSI)', '%', d.gsi * 100);
  add('Qurilish', 'Umumiy qavatlar maydoni (GFA, yer usti)', 'm²', d.gfa);
  add('Qurilish', 'UMN (66-band, turar joy uchastkalari)', '', d.umn, ua ? `yer usti qavatlar maydoni / turar joy binosi uchastkasi; ${NOT_DBN}` : 'yer usti qavatlar maydoni / turar joy binosi uchastkasi; ≤ 4,5');
  add('Qurilish', 'FAR (brutto, butun uchastka)', '', d.far);
  add('Qurilish', 'Oʻrtacha qavatlar', 'qavat', d.avgFloors);
  for (const [f, n] of Object.entries(d.resByFloors ?? {}).sort((a, b) => +a[0] - +b[0])) if (n > 0) add('Qurilish', `${f} qavatli turar joy binolari`, 'ta', n);
  add('Qurilish', 'Turar joy GFA', 'm²', d.resGfa);
  add('Qurilish', 'Noturar GFA', 'm²', d.gfa - d.resGfa);
  if (d.antresol > 0) add('Qurilish', 'Antresollar (GFA ga kiritilgan)', 'm²', d.antresol, 'ShNQ 2.08.02-23, 11-ilova, 1-band: antresollar binoning umumiy maydoniga kiradi; 1-qavat maydonining 40 % i (andoza)');
  add('Turar joy', 'Kvartiralar umumiy maydoni (netto)', 'm²', d.resNet, `GFA × ${s.netToGross}`);
  add('Turar joy', 'Kvartiralar soni', 'ta', Math.round(d.apartments), d.aptSource === 'sxema' ? `kvartira sxemasi (miks ${s.aptMix.join('/')} %)` : `oʻrtacha ${s.aptNet} m² boʻyicha taxmin`);
  // 20.11 (Qamashi albomi): kvartiralar xonalar soni boʻyicha va turar joy binolari qavatlar boʻyicha — albom TIK ida toʻliq
  for (const [k, n] of Object.entries(d.aptByRooms ?? {}).sort((a, b) => +a[0] - +b[0])) if (n > 0) add('Turar joy', `${k} xonali`, 'ta', n, d.apartments > 0 ? `${Math.round(n / d.apartments * 100)} %` : undefined);
  if (d.apartments > 0) add('Turar joy', 'Oʻrtacha kvartira (netto)', 'm²', d.resNet / d.apartments);
  if (extra?.aptOk != null && extra.apts) add('Turar joy', 'Insolyatsiya va yoʻnalish talabiga mos kvartiralar', '%', extra.aptOk / extra.apts * 100, 'SanQvaN 0102-25, 94, 95, 15');
  add('Turar joy', 'Aholi', 'kishi', Math.round(d.population), ua ? '2,5 kishi / xonadon (ДБН Б.2.2-12:2019, п. 6.1.5)' : `${s.m2PerPerson} m²/kishi`);
  add('Turar joy', 'Aholi zichligi', 'kishi/ga', d.density, 'ShNQ 2.07.01-23, 84-band: ≤ 400');
  add('Turar joy', 'Uy-joy fondi zichligi', 'm²/ga', d.housingDensity, '82-band, 3-jadval');
  add('Iqtisod', 'Ish oʻrinlari (taxmin)', 'ta', Math.round(d.jobs), 'noturar GFA ÷ bandlik zichligi (core/jobs.ts)');
  if (d.population > 0) add('Iqtisod', 'Ish oʻrinlari aholiga nisbati', '', d.jobsRatio, '1,0 dan past — yotoqxona tuman');
  // 11.11 (c75): binosiz maktab parseli — 0; izohda «bino / uchastka» sigʻimi
  const sp = (d.schoolPlots ?? []).filter(p => p.bld), spN = sp.length ? ` · ${sp.map(p => `${p.built} / ${p.plot} oʻrin`).join('; ')}` : '';
  add('Ijtimoiy', 'Maktab oʻrinlari (binosi bor parsellar)', 'oʻrin', d.schoolCap, ua ? `${NOT_DBN} (${UA_SOC_SRC})` : `talab ≥ ${Math.ceil(d.population * 0.165)} (5-ilova)${spN}`);
  add('Ijtimoiy', 'MTM oʻrinlari (binosi bor parsellar)', 'oʻrin', d.mtmCap, ua ? `${NOT_DBN} (${UA_SOC_SRC})` : `talab ≥ ${Math.ceil(d.population * 0.07)} (5-ilova)`);
  add('Yashil', 'Yashil zonalar', 'm²', d.greenArea);
  add('Yashil', 'Yashil zona, kishi boshiga', 'm²/kishi', ua ? uaGreenPP(d) : d.greenPerPerson, '36-jadval: ≥ 3–4');
  if (d.yardGreen > 0) { add('Yashil', 'Hovlilar maysasi', 'm²', d.yardGreen); add('Yashil', 'Hovli maydonchalari', 'm²', d.playGot, `talab ${Math.round(d.playNeed)} (4-jadval)`); add('Yashil', 'Hovli daraxtlari', 'ta', d.yardTrees); }
  add('Yashil', 'Yashillik darajasi (86-band)', '%', d.greenShareTotal * 100, ua ? '≥ 25' : '≥ 30');
  if (d.greenRoof > 0) add('Yashil', 'Yashil tomlar', 'm²', d.greenRoof);
  if (d.pv.kwp > 0) { add('Energiya', 'Quyosh panellari quvvati', 'kWp', d.pv.kwp, `panellar ${Math.round(d.pv.panel)} m² × ${String(PV2.p).replace('.', ',')} kWp/m² (tomning boʻsh qismidan ${Math.round(d.solarRoof)} m²; qatorlar ${PV2.tilt}°, soyasiz oraliq)`); if (ua) add('Energiya', 'Yillik ishlab chiqarish', 'MWh/yil', null, NOT_DBN); else add('Energiya', 'Yillik ishlab chiqarish', 'MWh/yil', d.pv.mwh, `ShNQ 2.04.15-23, 93-band: E ${PV2.E} kWh/m² (Toshkent) × K₀ × (1 − ${String(PV2.Kyoq).replace('.', ',')})`); }
  add('Transport', 'Avtoturargoh talabi', 'joy', d.parkingReq, '416-band, 29-jadval');
  add('Transport', 'Avtoturargoh taʼminoti', 'joy', d.parkingProv);
  if (ua) {   // 22.12 (DBN 1-toʻplam): elektromobil joylari va pana talabi (core/uacd)
    if (d.parkingProv > 0) add('Transport', 'Elektromobil quvvatlash joylari', 'joy', s.uaEv ?? null, `talab ≥ ${uaEvNeed(d.parkingProv)} (ДБН Б.2.2-12, п. 10.8.34)`);
    const sp = Math.round(uaShelterPersons(d, doc)), sa = uaShelterArea(sp);
    if (sa > 0) add('Fuqaro muhofazasi', 'Pana: asosiy xona talabi', 'm²', sa, `${sp} × 0,6 m² (ДБН В.2.2-5:2023, п. 6.18, дод. Б)`);
  }
  for (const x of extra?.svc ?? []) add('Xizmatlar', `${x.name} — ${x.r} m radiusda aholi`, '%', x.share * 100, ua ? (/bekat/i.test(x.name) ? 'ДБН Б.2.2-12:2019, п. 10.4.9' : /metro/i.test(x.name) ? 'ДБН Б.2.2-12:2019, п. 10.4.6' : /poliklinika|mahalla/i.test(x.name) ? 'andoza' : 'ДБН Б.2.2-12:2019, дод. Е.5') : /bekat/i.test(x.name) ? '382-band' : /metro/i.test(x.name) ? 'taxmin (800 m)' : '539-band, 38-jadval');
  if (demo) {
    add('Buzish', 'Buziladigan mavjud binolar', 'ta', demo.gone);
    add('Buzish', 'Buziladigan binolar dogʻi', 'm²', demo.foot);
    add('Buzish', 'Buziladigan binolar qavatlar maydoni (taxmin)', 'm²', demo.floorArea, 'OSM balandligi ÷ 3,2 m');
    add('Buzish', 'Saqlanadigan mavjud binolar', 'ta', demo.kept);
  }
  const c = extra?.comp;
  if (c) {
    const law = extra?.regime === 'orq1149' ? 'OʻRQ-1149 (renovatsiya)' : 'OʻRQ-781 (olib qoʻyish)';
    add('Koʻchirish', 'Koʻchiriladigan xonadonlar (taxmin)', 'ta', c.households);
    if (c.check) { add('Koʻchirish', 'Noturar yerdagi binolar (joyida tekshiriladi)', 'ta', c.check); add('Koʻchirish', 'Ularda odam yashasa, yana xonadonlar', 'ta', c.checkHh); }
    if (c.unknown) add('Koʻchirish', 'Qavati nomaʼlum binolar (hisobga kirmagan)', 'ta', c.unknown);
    add('Koʻchirish', 'Bozor qiymati', '$', c.market, extra?.priceSource ? `narx: ${extra.priceSource}` : 'narx kiritilmagan');
    add('Koʻchirish', `Noqulaylik uchun ${c.pct} %`, '$', c.inconvenience, law);
    add('Koʻchirish', 'Ijara, koʻchish, boy berilgan foyda', '$', c.rent + c.moving + c.profit);
    add('Koʻchirish', 'Jami (dastlabki baho, baholovchi xulosasi emas)', '$', c.total, c.missing.length ? `narxi yoʻq: ${c.missing.join(', ')}` : undefined);
    if (d.gfa > 0) add('Koʻchirish', 'Jami, loyiha GFA ga', '$/m²', c.total / d.gfa);
    add('Koʻchirish', 'Qaytariladigan turar joy maydoni', 'm²', c.resArea, d.resNet > 0 ? `loyiha kvartiralarining ${Math.round(c.resArea / d.resNet * 100)} %` : undefined);
  }
  return R;
}

/** Binolar jadvali (Excel) */
export function buildingRows(doc: Project): (string | number)[][] {
  const fr = frame(doc.origin);
  return doc.buildings.map((b, i) => {
    const a = area(b.footprint.map(fr.toLocal));
    return [i + 1, useDef(b.use).name, b.gen?.kind ?? 'qoʻlda', b.floors, b.nonRes, b.z0 ?? 0, Math.round(a * 10) / 10, Math.round(a * b.floors), Math.round(bLevels(doc.settings, b).top * 10) / 10];
  });
}
export const BUILDING_HEAD = ['№', 'Funksiya', 'Turi', 'Qavatlar', 'Noturar qavatlar', 'Stilobat ustida (qavat)', 'Dogʻ, m²', 'GFA, m²', 'Balandlik, m'];
