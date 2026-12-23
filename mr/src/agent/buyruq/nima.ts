/**
 * Ushlangan obyekt haqida asosiy oqimda darrov bilinadigani: nomi, oʻlchami, tutash seksiyalari, mos tayyor buyruqlar.
 * Ishchi oqim kutilmaydi, buyruq oynasi shu zahoti ochiladi. Nomlar holat.ts dagi bilan bir xil: B-12 — hujjatdagi oʻrni.
 */
import type { Project } from '../../core/doc';
import { frame, obb2, type XY } from '../../core/geo';
import { profileById, profileWidth } from '../../core/profiles';
import { useDef } from '../../core/uses';
import { profileToKs } from '../../kochasoz/fromMr';
import { fmt } from '../../ui/dom';
import type { Nima, ObTur } from './oddiy';
import type { Qulf } from './tur';
import { kichik } from './kichik';
import { kalitmi, mark, tf, tr } from '../../i18n';
import { zanjir } from './zanjir';

/** ids — bino va koʻchada id, dahada nomi (D-3), atrofdagilarda OSM raqami. nuqta, z — barmoq bosgan joy (z — dengiz sathidan emas, sahna balandligi) */
export interface Ushlangan { tur: ObTur; ids: (string | number)[]; nuqta: XY; z: number; qavat?: number; devor?: number; /** yechim uchun birga oʻzgaradigan binolar (koʻcha kengaysa — uning boʻyidagilar) */ qosh?: string[] }
export interface DahaF { nom: string; ga: number; vazifa: string; ring: XY[]; bino: string[] }
export interface AtrofF { id: number; h: number; ring: XY[]; /** uchastka ichida: saqlash yoki buzish mumkin */ ichida: boolean }
export interface YolF { id: number; en: number; nom?: string; pts: XY[] }
/** Hujjatning oʻzida tayyor turmaydigan narsalar — muharrirdan */
export interface Manba { dahalar(): DahaF[]; bino(id: number): AtrofF | null; yol(id: number): YolF | null }
/** butun — ushlangan seksiya qoʻshnilari bilan bitta bino boʻlsa, hamma seksiyalari */
export interface Fakt { nom: string; izoh: string; nima: Nima; butun: string[]; tayyor: string[] }

const n1 = (v: number): string => fmt(v, Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1), oraliq = (v: number[]): string => { const a = Math.min(...v), b = Math.max(...v); return a === b ? `${a}` : `${a}–${b}`; };
const nomlar = (xs: string[], nima: string): string => (xs.length <= 3 ? xs.join(', ') : `${xs.length} ta ${nima}`);
const uzunligi = (l: XY[]): number => l.reduce((t, p, i) => t + (i ? Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);

/** Qismlardan yigʻiladigan izoh: kaliti lugʻatda «¦» bilan tugaydi, shunda u butun saytdagi teskari qidiruvga (tr) aralashmaydi */
export const tq = (kalit: string, q: Record<string, unknown>): string => tf(`${kalit}¦`, q);
const GAP = /(?<=[.!?])\s+(?=[\p{Lu}«(\d])/u;
/**
 * Hisob va AI koʻchani K-1 deb biladi, odam esa Labdagi nomini koʻradi: «Koʻcha 1» — tanlangan tilda.
 * Avval matn tarjima qilinadi (andozada nom boʻshliqsiz «K-1» holida ushlanadi), keyin nom qoʻyiladi.
 * Dvigatel izohi bir necha gapdan yigʻiladi: lugʻatda butun matn boʻlmasa, har gap alohida tarjima qilinadi.
 */
export const nomla = (s: string): string => {
  const r = (kalitmi(s) ? tr(s) : s.split(GAP).map(tr).join(' ')).replace(/\bK-(\d+)/g, (_m, n: string) => tq('Koʻcha ${a}', { a: n }));
  return r === s ? r : mark(r, () => s);
};
/** null — obyekt hujjatda qolmagan */
export function fakt(doc: Project, u: Ushlangan, m: Manba): Fakt | null {
  const fr = frame(doc.origin);
  if (u.tur === 'bino') {
    const hamma = doc.buildings.map((b, i) => ({ id: b.id, b, nom: `B-${i + 1}`, ring: b.footprint.map(fr.toLocal) as XY[] })), bs = hamma.filter(x => u.ids.includes(x.id)); if (!bs.length) return null;
    const x = bs[0], o = obb2(x.ring), d = useDef(x.b.use), st = x.b.gen?.kind === 'stilobat', z = zanjir(hamma.filter(q => q.b.gen?.kind !== 'stilobat'), bs.filter(q => q.b.gen?.kind !== 'stilobat').map(q => q.id)), bir = bs.length === 1, f = x.b.floors;
    const q = bir ? u.qavat : undefined, dv = bir ? u.devor : undefined;
    return {
      nom: nomlar(bs.map(q => q.nom), 'bino'), izoh: bir ? `${st ? 'stilobat, ' : ''}${f} qavat, ${n1(o.L)} × ${n1(o.S)} m, ${kichik(d.name)}` : `${oraliq(bs.map(q => q.b.floors))} qavat`, butun: z.length > bs.length ? z.map(q => q.id) : [],
      nima: { tur: 'bino', devor: dv != null, qavat: q, hozir: bir ? { qavat: f, uzunlik: o.L, en: o.S, qavatH: doc.settings.floorHeight } : { qavatH: doc.settings.floorHeight } },
      tayyor: [...(q && q >= 2 && q <= f && !st ? [`${q}-qavatdan yuqorisi 3 m ichkariga`] : []), ...(dv != null ? ['Shu devor 2 m tashqariga'] : []), ...(st ? [] : ['1 qavat qoʻsh', ...(bs.every(q => q.b.floors > 1) ? ['1 qavat kamaytir'] : [])]), ...(bs.every(q => useDef(q.b.use).res > 0 && q.b.floors > 1 && !q.b.nonRes && !q.b.mtm) ? ['1-qavat savdo'] : []), ...(st ? [] : ['Yoniga nusxa'])],
    };
  }
  if (u.tur === 'kocha') {
    const ks = doc.streets.map((s, i) => ({ s, nom: `K-${i + 1}`, ax: s.axis.map(fr.toLocal) as XY[] })).filter(x => u.ids.includes(x.s.id)); if (!ks.length) return null;
    const x = ks[0], p = profileById(x.s.profile), W = profileWidth(p), a = x.ax[0], b = x.ax[x.ax.length - 1], g: Record<string, number[]> = {}; for (const e of profileToKs(p, p.name).els) (g[e[0]] ??= []).push(e[1]);
    return {
      nom: nomlar(ks.map(q => q.nom), 'koʻcha'), izoh: ks.length === 1 ? `eni ${n1(W)} m, uzunligi ${n1(uzunligi(x.ax))} m` : `eni ${oraliq(ks.map(q => Math.round(profileWidth(profileById(q.s.profile)))))} m`, butun: [],
      nima: { tur: 'kocha', hozir: { en: W, yon: Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 'sharq–gʻarb' : 'shimol–janub', qism: Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.reduce((s, q) => s + q, 0) / v.length])) } },
      tayyor: [g.velo ? 'Velo yoʻlakni olib tashla' : 'Velo yoʻlak qoʻsh', g.yash ? 'Trotuarni 1 m kengaytir' : 'Daraxt qatori qoʻsh', `Kengligi ${Math.abs(W - 20) < 0.5 ? 25 : 20} m`, 'Piyoda koʻchasi'],
    };
  }
  if (u.tur === 'daha') {
    const ds = m.dahalar().filter(d => u.ids.includes(d.nom)); if (!ds.length) return null; const f = doc.buildings.filter(b => ds.some(d => d.bino.includes(b.id)) && b.gen?.kind !== 'stilobat').map(b => b.floors), n = ds.reduce((t, d) => t + d.bino.length, 0), mx = Math.max(0, ...f), tur = useDef(ds[0].vazifa);
    return {
      nom: nomlar(ds.map(d => d.nom), 'daha'), izoh: `${fmt(ds.reduce((t, d) => t + d.ga, 0), 2)} ga, ${n ? `${n} ta bino, ${oraliq(f.length ? f : [0])} qavat` : 'binosiz'}, ${kichik(tur.name)}`, butun: [],
      nima: { tur: 'daha', hozir: { qavat: mx || undefined } },
      tayyor: [...(tur.build && tur.group !== 'Ijtimoiy' ? [n ? 'Boshqa variant' : 'Binolarni joyla', ...(mx > 4 ? [`${mx > 9 ? 9 : mx - 1} qavatdan oshmasin`] : [])] : []), tur.id === 'maktab' ? 'Bogʻcha qil' : 'Maktab qil', 'Shu yerga bino qoʻy'],
    };
  }
  if (u.tur === 'atrof') {
    const bs = u.ids.map(id => m.bino(id as number)).filter((b): b is AtrofF => !!b && !(doc.removed ?? []).includes(b.id)); if (!bs.length) return null; const x = bs[0], ich = bs.every(b => b.ichida), saq = bs.every(b => doc.keep.includes(b.id)), v = doc.ctxUse?.[String(x.id)];
    return {
      nom: bs.length === 1 ? 'Mavjud bino' : `${bs.length} ta mavjud bino`, izoh: [`${n1(x.h)} m baland`, v === 'turar' ? 'turar joy' : v === 'noturar' ? 'noturar' : '', ich ? (saq ? 'saqlanadi' : 'buziladi') : 'uchastkadan tashqarida'].filter(Boolean).join(', '), butun: [], nima: { tur: 'atrof' },
      tayyor: [...(ich ? [saq ? 'Buz' : 'Saqla'] : ['Olib tashla']), ...(v === 'turar' ? [] : ['Turar joy']), ...(v === 'noturar' ? [] : ['Noturar bino'])],
    };
  }
  const ys = u.ids.map(id => m.yol(id as number)).filter((y): y is YolF => !!y && !(doc.removedRoads ?? []).includes(y.id)); if (!ys.length) return null;
  return { nom: ys.length === 1 ? 'Mavjud yoʻl' : `${ys.length} ta mavjud yoʻl`, izoh: [ys[0].nom, `eni ${n1(ys[0].en)} m`].filter(Boolean).join(', '), butun: [], nima: { tur: 'yol', hozir: { en: ys[0].en } }, tayyor: ['Loyihaga ol', 'Olib tashla'] };
}

export function qulf(u: Ushlangan, ekran?: Qulf['ekran']): Qulf {
  const s = (t: ObTur): string[] => (u.tur === t ? u.ids.map(String) : []), n = (t: ObTur): number[] => (u.tur === t ? u.ids.map(Number) : []);
  return { bino: [...new Set([...s('bino'), ...(u.qosh ?? [])])], kocha: s('kocha'), daha: s('daha'), atrof: n('atrof'), yol: n('yol'), nuqta: u.nuqta, ...(u.ids.length === 1 ? { qavat: u.qavat, devor: u.devor } : {}), ...(ekran ? { ekran } : {}) };
}
