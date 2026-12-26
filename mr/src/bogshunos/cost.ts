import { garageInventory } from './garaj';
/**
 * Bogʻshunos — yiriklashtirilgan smeta (14.11.2026; 22.12: narxlar kitobi `narx.ts`, yuzalar vektordan `balans.ts`).
 *
 * Usul: hajm × birlik narxi (konsepsiya bosqichi). Hajmlar — loyihadan (variant, ekish, tarmoqlar moduli) avtomatik; birlik narxi — narxlar kitobidan
 * yoki foydalanuvchidan. Har satr va jami past–yuqori oraliq bilan. Narxi topilmagan band «—» boʻlib qoladi (raqam oʻylab topilmaydi).
 * Rasmiy smeta (resurs usuli) — ishchi loyiha bosqichida.
 *
 * 22.12 (bir narsa ikki marta sanalmaydi): bir kalitdagi hajmlar qoʻshiladi; hojatxona, ichimlik favvorasi va yoritkich faqat tarmoqlar modulidan
 * sanaladi (jihoz roʻyxatidagisi ham oʻsha yerda isteʼmolchi yoki yoritkich); maydoncha jihozi yo alohida satrlarda, yo m² narxida.
 */
import type { MPoly } from './types';
import type { Ctx } from './analyze';
import type { DesignOut } from './design';
import type { Planting } from './planting';
import type { Nets } from './nets';
import { TIERS, ZONES, type Tier, type ZoneKind } from './catalog';
import { furnById, tarmoqda } from './library';
import { balans } from './balans';
import { PRICE0, hisobla, type Price, type Smeta } from './narx';
export { PRICE0, GRP, hisobla, mergePrices, type Line, type Price, type Smeta, type UserPrices } from './narx';

export interface CostSrc { C: Ctx; DO: DesignOut; PL: Planting | null; N: Nets | null; hovli: boolean; uya?: number; earth?: number }
/** asos (T): bruschatka, tosh va rezina ostida 15 sm chaqiq tosh — `library.ts` PIROG; asfalt narxiga asos kirgan */
const ASOS = 0.15, ASOSLI = ['yol_asosiy', 'yol_ikkinchi', 'yol_promenada', 'yol_yugurish', 'z_maydon', 'bolalar', 'sport', 'z_workout'], BORDYURLI: Tier[] = ['asosiy', 'ikkinchi', 'promenada'];
/** hajmi zona yuzasidan emas, boshqa joydan olinadigan zonalar: oʻtloq va maysa — balansdan */
const ZONA_TASHQI: string[] = ['otloq', 'tadbir', 'yongin', 'sport_mavjud', 'amfiteatr', 'terrasa', 'qushxona'];
const uz = (g: [number, number][]) => g.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - g[i - 1][0], q[1] - g[i - 1][1]) : 0), 0);
const cheti = (mp: MPoly) => mp.reduce((s, pg) => s + pg.reduce((a, r) => a + uz([...r, r[0]]), 0), 0);

export function quantities(S: CostSrc): { k: string; grp: string; q: number }[] {
  const { DO, C, N } = S, V = DO.V, B = balans(C, DO, S.hovli), T = S.PL?.trees ?? [], Q = new Map<string, { k: string; grp: string; q: number }>();
  const add = (k: string, grp: string, q: number) => { if (!(q > 0)) return; const x = Q.get(k); if (x) x.q += q; else Q.set(k, { k, grp, q }); };
  // yoʻllar: hovlida yaxlit qoplama yuzasi yoʻl turlariga ulushi boʻyicha boʻlinadi (chorrahalar ikki marta sanalmaydi); zina va rampa — uzunlik
  const yw = (t: Tier) => V.paths.filter(p => p.tier === t).reduce((s, p) => s + p.w * uz(p.g), 0), TT = (Object.keys(TIERS) as Tier[]).filter(t => t !== 'zina' && t !== 'rampa');
  const jami = TT.reduce((s, t) => s + yw(t), 0), f = S.hovli && V.pave?.length && jami > 0 ? B.yolak / jami : 1;
  for (const t of TT) add(TIERS[t].price, 'yol', yw(t) * f);
  add('yol_servis', 'yol', B.yongin);
  const zn = (Object.keys(ZONES) as ZoneKind[]).filter(k => !ZONA_TASHQI.includes(k) && B.zona[k]);
  for (const k of zn) if (ZONES[k].price === 'z_maydon') add('z_maydon', 'yol', B.zona[k]);
  // sport: hovlida Master reja maydonchasi ham yangi quriladi, bogʻda mavjudi qoladi
  const sport = (B.zona.sport_yangi ?? 0) + (S.hovli ? B.zona.sport_mavjud ?? 0 : 0);
  for (const k of zn) if (ZONES[k].price !== 'z_maydon') add(ZONES[k].price, ['yomgir', 'botqoq', 'maysa'].includes(ZONES[k].price) ? 'yashil' : 'dastur', k === 'sport_yangi' ? sport : B.zona[k]);
  if (sport && !B.zona.sport_yangi) add('sport', 'dastur', sport);
  add('amfiteatr', 'dastur', B.zona.amfiteatr ?? 0); add('terrasa', 'dastur', B.zona.terrasa ?? 0);
  // maydoncha jihozi: kutubxonadan qoʻyilgan jihoz boʻlmasa — m² boʻyicha
  const F = V.furn ?? [], bor = (c: string) => F.some(x => furnById(x.id)?.cat === c);
  if (!bor('oyin')) add('jihoz_bolalar', 'dastur', Q.get('bolalar')?.q ?? 0);
  if (!bor('sport')) add('jihoz_sport', 'dastur', Q.get('sport')?.q ?? 0);
  add('asos', 'yol', ASOS * ASOSLI.reduce((s, k) => s + (Q.get(k)?.q ?? 0), 0));
  add('bordyur', 'yol', S.hovli && V.pave?.length ? cheti(V.pave) : 2 * V.paths.filter(p => BORDYURLI.includes(p.tier)).reduce((s, p) => s + uz(p.g), 0));
  add('zina_rampa', 'yol', V.m.zina + V.m.rampa); add('koprik', 'yol', V.bridges.reduce((s, b) => s + b.w * uz(b.g), 0));
  add('maysa', 'yashil', B.maysa); add('otloq', 'yashil', B.otloq);
  const yirik = (t: (typeof T)[number]) => t.sp.size.startsWith('Д1') || t.sp.size.startsWith('Д2');
  add('daraxt_yirik', 'yashil', T.filter(t => t.sp.g !== 'igna' && yirik(t)).length); add('daraxt_kichik', 'yashil', T.filter(t => t.sp.g !== 'igna' && !yirik(t)).length); add('igna', 'yashil', T.filter(t => t.sp.g === 'igna').length);
  const garage = garageInventory(C).counts;
  add('buta', 'yashil', (S.PL?.shrubs ?? []).reduce((s, b) => s + b.n, 0)); add('kochirish', 'yashil', (S.PL?.counts.kochiriladi ?? 0) + garage.kochiriladi); add('kesish', 'yashil', (S.PL?.counts.kesiladi ?? 0) + garage.kesiladi);
  add('yer', 'dastur', V.m.earth + (S.earth ?? 0));
  // tarmoqlar
  const R = (k: string) => N?.routes.find(r => r.kind === k)?.len ?? 0, kl = (N?.cons ?? []).filter(c => c.id.startsWith('irr')).length;
  add('suv', 'tarmoq', R('suv')); add('kanal', 'tarmoq', R('kanal'));
  if (kl) { add('sugorish', 'tarmoq', R('sugorish')); add('sug_klapan', 'tarmoq', kl); add('sug_sepgich', 'tarmoq', Math.ceil(B.maysa / 20)); add('sug_pult', 'tarmoq', Math.ceil(kl / 16)); }
  add('kabel', 'tarmoq', R('elektr')); add('aloqa', 'tarmoq', R('aloqa'));
  // jihozlar: tarmoqqa ulanadiganlari — tarmoqlar modulidan, qolgani roʻyxatdan
  const L = N?.lamps ?? [], K = N?.cons ?? [];
  add('ustun', 'jihoz', L.filter(l => l.kind === 'ustun').length); add('past', 'jihoz', L.filter(l => l.kind === 'past').length);
  add('wc', 'jihoz', K.filter(c => c.id.startsWith('wc')).length); add('favvora', 'jihoz', K.filter(c => /^s?fav/.test(c.id)).length); add('kamera', 'jihoz', K.filter(c => c.id.startsWith('cam')).length); add('uya', 'jihoz', S.uya ?? 0);
  for (const x of F) if (!N || !tarmoqda(x.id)) add(`f_${x.id}`, 'jihoz', 1);
  return [...Q.values()].map(x => ({ ...x, q: Math.round(x.q) })).filter(x => x.q > 0);
}

export const smeta = (S: CostSrc, book: Price[] = PRICE0): Smeta => hisobla(quantities(S), book);
