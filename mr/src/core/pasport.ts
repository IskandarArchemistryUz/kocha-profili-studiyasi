/**
 * 22.12 (egasi: «renderlar geometriya bilan birga-bir chiqsin»; misol — loyihada yoʻq parkovka paydo boʻlgan): loyiha pasporti.
 * Render modeliga qisqa inglizcha tavsif: kadr ranglari nimani anglatadi, loyihada nima bor va nima YOʻQ. Hammasi hujjatdan olinadi.
 * Server hint chegarasi 1500 belgi (server/src/render/prompt.js MAX_HINT) — muhimi oldin, sigʻmagan gap butunligicha tushib qoladi.
 */
import type { Project } from './doc';
import { isActive, type Limit } from './limits';
import { profileById, profileWidth, type PartKind } from './profiles';
import { roofUseOf, shapeOf } from './roof';

export const MAX_HINT = 1500;

/** Toza kadrdagi yuza turi: rangi (sahna uslubidan qatʼi nazar bir xil) va modelga aytiladigan nomi */
export const TOZA: Record<string, { c: number; en: string }> = {
  qatnov: { c: 0x55585e, en: 'dark grey = asphalt carriageway' },
  parkovka: { c: 0x8f939c, en: 'mid grey strip along the carriageway = parking lane' },
  trotuar: { c: 0xcdbfa6, en: 'beige = paved footpath, pedestrians only' },
  yashil: { c: 0x7fae5a, en: 'green = well-kept real grass with natural variation, open where no tree is shown' },
  velo: { c: 0xb5563f, en: 'brick red = cycle track' },
  avtobus: { c: 0x8f4a42, en: 'dark red = bus lane' },
  tramvay: { c: 0x74706a, en: 'warm grey = tram track' },
  yongin: { c: 0xb3aa9a, en: 'grey-beige = fire access lane, no cars' },
  bolalar: { c: 0xe0a458, en: 'orange = playground' },
  sport: { c: 0x4f9a72, en: 'blue-green = sports pitch' },
  dam: { c: 0xb99f76, en: 'light brown = rest area' },
  xojalik: { c: 0xa9a59c, en: 'light grey = service yard' },
  suv: { c: 0x2f8fc4, en: 'blue = open water' },
  tashqi: { c: 0xc3c79f, en: 'pale olive = open grassland outside the site, nothing built there' },   // oq fonni model oʻzi oʻylab topgan binolar bilan toʻldirardi
};
export type TozaTur = keyof typeof TOZA;

/** Kanal / daryo eni kiritilmagan boʻlsa — taxmin, m (OSM oʻq chizigʻida en yoʻq) */
export const SUV_EN: Record<string, number> = { kanal: 5, daryo: 10, kol: 5, bezak: 3 };
export const suvEn = (l: Pick<Limit, 'suv'>): number => l.suv?.en ?? SUV_EN[l.suv?.t ?? 'daryo'];
/** Kadrda suv boʻlib koʻrinadigan obyektlar: saqlanadi va usti yopilmagan */
export const ochiqSuv = (ls: Limit[] | undefined): Limit[] => (ls ?? []).filter(l => l.kind === 'suv' && isActive(l) && !l.suv?.yopiq);
export const yopiqSuv = (ls: Limit[] | undefined): Limit[] => (ls ?? []).filter(l => l.kind === 'suv' && isActive(l) && !!l.suv?.yopiq);

const PART_EN: Record<PartKind, string> = { trotuar: 'footpath', yashil: 'green strip', velo: 'cycle track', parkovka: 'parking lane', qatnov: 'carriageway', ajratuvchi: 'green median', avtobus: 'bus lane', tramvay: 'tram track' };
const m1 = (v: number): string => String(Math.round(v * 10) / 10);

/** Loyiha Oʻrta Osiyodami: qoʻshni mavzelar shu yerga xos chiqsin (Yevropa kvartali emas) */
const ortaOsiyo = (o?: Project['origin']): boolean => !!o && o[0] > 55 && o[0] < 80 && o[1] > 36 && o[1] < 46;

/** bor — kadr olinayotgan sahnada uchragan yuza turlari (rang izohi faqat shular uchun), «daraxt» va «atrof» (mavjud qoʻshni binolar); joy — tavsifga qolgan belgi soni */
export function pasport(doc: Pick<Project, 'streets' | 'garages' | 'limits'> & Partial<Pick<Project, 'origin' | 'buildings'>>, bor: Iterable<string>, joy = MAX_HINT): string {
  const has = new Set(bor), out: string[] = [];
  const prof = [...new Map(doc.streets.map(s => { const p = profileById(s.profile); return [p.id, p] as const; })).values()];
  const pk = prof.filter(p => p.parts.some(x => x.k === 'parkovka')).length, ochiqP = doc.garages.some(g => g.kind === 'yer_usti');
  // 1) mashina va parkovka — eng koʻp uchragan xato
  if (!pk && !ochiqP) out.push('NO PARKING bays, car parks or parked cars. A few cars drive only on dark grey asphalt.');
  else out.push(`Parked cars ONLY in ${[pk ? 'the mid grey parking lanes along the carriageway' : '', ochiqP ? 'the marked open car park' : ''].filter(Boolean).join(' and ')}; ${pk && pk < prof.length ? 'streets without that strip have none, only a few moving cars' : 'no other parking'}; no cars on lawns or footpaths.`);
  // 2) suv: faqat ochigʻi; usti yopilgani — oddiy yer
  const oc = ochiqSuv(doc.limits), yo = yopiqSuv(doc.limits);
  if (oc.length) { const kan = oc.filter(l => !l.rings?.length); out.push(`Open water exactly where blue is shown${kan.length ? ` (canal about ${m1(Math.max(...kan.map(suvEn)))} m wide, in culverts under the level streets)` : ''}, nowhere else${kan.length > 1 ? '; every blue strip is a separate canal: never merge or widen them, keep the lawn between' : ''}.`); }
  else out.push(yo.length ? 'The canal here runs in a covered underground channel: no visible water.' : 'No water, canal or pond.');
  // 3) Loyiha boʻyicha mavjud detalni faqat kadrda koʻringan joyida saqlaymiz.
  const binolar = doc.buildings?.filter(b => b.floors > 0) ?? [], tomlar = binolar.map(roofUseOf);
  const balkon = binolar.some(b => b.floors > 1 && b.bal && b.bal !== 'yoq'), panel = tomlar.some(r => r.pv > 0);
  const saqla = [
    binolar.some(b => b.mat || b.col || b.base || b.topMat) && 'facade materials and colours',
    balkon && 'balconies', binolar.some(b => shapeOf(b.roof) !== 'tekis') && 'pitched roofs',
    tomlar.some(r => r.green > 0) && 'green roofs', panel && 'solar panels',
  ].filter(Boolean);
  if (saqla.length) out.push(`Keep ${saqla.join(', ')} exactly where shown.`);
  out.push(`DO NOT ADD: extra trees, bridges, ${balkon ? '' : 'balconies, '}${panel ? '' : 'solar panels, '}extra canopies, zebra crossings, extra paths, roads, fences, sports or play areas, ${has.has('atrof') ? 'new' : 'neighbouring'} buildings, text.`);
  // 24.12 (egasi: «daraxtlar dumaloq, atrofdagi binolar quti holicha qolyapti»): yuqoridagi taqiqlar bilan model maket belgilarini ham aynan koʻchirgan — belgi nimani anglatishi aytiladi
  if (has.has('daraxt')) out.push('TREES: at each blob grow a real mature plane, elm or maple with a unique, loose crown, branches and gaps, never clipped.');
  if (has.has('atrof')) out.push(`THE PROJECT = just completed new housing: clean facades, new windows, original roof shapes, no stains or decay. SIMPLE BLOCKS around it = the older existing city: same footprint and height, but ordinary real ${ortaOsiyo(doc.origin) ? 'Central Asian houses and panel blocks, slate or metal roofs' : 'buildings with detailed walls, windows and roofs'}, never blank volumes; open ground there stays open: grass and earth, no new houses or sheds.`);
  if (doc.limits?.some(l => l.kind === 'elu' && isActive(l) && l.poles?.length && l.elu !== 'kabel' && l.elu !== 'demontaj')) out.push('Thin lines on poles = existing overhead power line: thin wires only, no beam or gantry over the road.');
  // 4) ranglar izohi
  const key = Object.entries(TOZA).filter(([k]) => has.has(k)).map(([k, v]) => k === 'tashqi' && has.has('atrof') ? 'pale olive = open grassland' : v.en);
  if (key.length) out.push(`INPUT COLOURS: ${key.join('; ')}. Keep every border in place.`);
  // 5) koʻcha kesimlari (chapdan oʻngga)
  for (const p of prof) out.push(`Street ${m1(profileWidth(p))} m wide: ${p.parts.map(x => `${PART_EN[x.k]} ${m1(x.w)}${x.lanes ? ` (${x.lanes} lanes)` : ''}`).join(', ')}.`);
  let t = '';
  for (const s of out) if (t.length + s.length + 1 <= joy) t += (t ? ' ' : '') + s;
  return t;
}
/** Kadr tavsifi + pasport, server chegarasi ichida */
export const hintBilan = (hint: string, doc: Parameters<typeof pasport>[0], bor: Iterable<string>): string => `${hint} ${pasport(doc, bor, MAX_HINT - hint.length - 1)}`.trim();
