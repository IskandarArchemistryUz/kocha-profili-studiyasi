/**
 * 07.12 — sahnaning yangi uslublari (topshiriq `claude/topshiriq-renderer-uslublar-07-12.md`, 2-bo‘lim; egasi 06.12–07.12).
 * 6 asosiy + Shtrix + Studiya (tungi). Sinka — olib tashlandi («ko‘zni charchatadi»).
 * Eski `styles.ts` (albom, rangli, arctic, funksiya, minimal) — o‘zgarmaydi: varaqlardagi akso uslublari aynan shular bilan chiziladi
 * (egasi 07.12: «varaqda hozirgi uslublar saqlansin, bular qo‘shimcha»). Bu jadval R1 da `applyStyle` ga ulanadi.
 * Qiymatlar — kanvas doskalaridagi boshlang‘ich qiymatlar; Rohatda ko‘z bilan tasdiqlanadi va faqat shu faylda o‘zgartiriladi.
 * Umumiy qoida (Uslub-tuzatish doskasi): atrof = fon + 1 pog‘ona, loyiha = fon − 3 pog‘ona, tuman = fon rangi; rang faqat ma’noli.
 */
export type SceneStyle2 = 'yengil' | 'zona' | 'aksent' | 'fasad' | 'maket' | 'karton' | 'shtrix' | 'studiya';

/** Bino rangi: tom, chap yon, o‘ng yon, qirra chizig‘i */
export interface Tone { top: string; side: string; side2: string; line: string }

export interface StyleDef {
  id: SceneStyle2;
  name: string;
  note: string;
  /** fon (tuman rangi ham shu) */
  bg: string;
  /** atrof (OSM) binolari */
  ctx: Tone;
  /** loyiha binolari (Fasad — material, Zona — daha yeri alohida) */
  proj: Tone;
  tree: string;
  /** soya shaffofligi 0…1 (0 — soyasiz) */
  shadow: number;
  /** deraza: rang va shaffoflik; null — derazasiz */
  win: { c: string; op: number } | null;
  /** tuman kuchi (fogAt ko‘paytiruvchisi) */
  fog: number;
  /** silet konturi, px: loyiha dahasi silet, loyiha ichki qirra, atrof */
  silet: { proj: number; inner: number; ctx: number };
  /** tanlov rangi (kontur; yuzalar shu rangning 10–12 %) */
  sel: string;
  /** qorong‘i fon (Studiya) */
  dark?: boolean;
  /** Zona: daha yeri funksiya bo‘yicha */
  zone?: Record<'turar' | 'aralash' | 'maktab' | 'yashil', string>;
  /** Fasad: material (tom, chap, o‘ng) */
  mat?: Record<'gisht' | 'suvoq' | 'beton' | 'yogoch', [string, string, string]>;
  /** Aksent: tanlangan daha yuzalari (och ko‘k — indigo emas) */
  accent?: Tone;
}

const SEL = '#2a6fb0';
const LIGHT_CTX: Tone = { top: '#f4f3ef', side: '#ecebe6', side2: '#e3e2dc', line: '#cfccc4' };

export const STYLES2: StyleDef[] = [
  { id: 'yengil', name: 'Yengil', note: 'ish rejimi — ingichka chiziq, deyarli soyasiz, atrof juda och',
    bg: '#fafaf8', ctx: { top: '#f3f2ee', side: '#e9e8e3', side2: '#e1e0da', line: '#c9c6bf' },
    proj: { top: '#ffffff', side: '#f3f2ee', side2: '#e8e7e2', line: '#7d7a73' },
    tree: '#e3e8dc', shadow: 0.10, win: { c: '#9a978f', op: 0.45 }, fog: 1, silet: { proj: 1, inner: 0.6, ctx: 0.5 }, sel: SEL },
  { id: 'zona', name: 'Zona', note: 'daha funksiyasi rangda, binolar oq',
    bg: '#fafaf8', ctx: { top: '#f3f2ee', side: '#e9e8e3', side2: '#e1e0da', line: '#c9c6bf' },
    proj: { top: '#ffffff', side: '#f1efe9', side2: '#e4e2db', line: '#8a877f' },
    tree: '#cfdcc3', shadow: 0.14, win: null, fog: 1, silet: { proj: 1, inner: 0.6, ctx: 0.5 }, sel: SEL,
    zone: { turar: '#e9c9a8', aralash: '#d8c3dc', maktab: '#f3dc8f', yashil: '#c8dcb5' } },
  { id: 'aksent', name: 'Aksent', note: 'hammasi oq-kulrang, tanlangan daha och ko‘k va qalin silet',
    bg: '#fafaf8', ctx: LIGHT_CTX, proj: { top: '#ffffff', side: '#f1f0ec', side2: '#e6e5e0', line: '#9a978f' },
    tree: '#edf0e8', shadow: 0.10, win: null, fog: 1, silet: { proj: 2.2, inner: 0.6, ctx: 0.5 }, sel: SEL,
    accent: { top: '#d6e4f2', side: '#c6d8ec', side2: '#b9cfe6', line: SEL } },
  { id: 'fasad', name: 'Fasad', note: 'loyiha binolari material rangida, atrof oq',
    bg: '#fafaf8', ctx: LIGHT_CTX, proj: { top: '#efe7d9', side: '#e3d9c8', side2: '#d4c9b6', line: '#6b6660' },
    tree: '#b7c9a7', shadow: 0.18, win: { c: '#5a4a3e', op: 0.35 }, fog: 0.85, silet: { proj: 1, inner: 0.6, ctx: 0.5 }, sel: SEL,
    mat: { gisht: ['#c78a6c', '#b87a5e', '#a66b50'], suvoq: ['#efe7d9', '#e3d9c8', '#d4c9b6'], beton: ['#c9c5bd', '#b8b4ab', '#a6a299'], yogoch: ['#d7b58a', '#c6a377', '#b39266'] } },
  { id: 'maket', name: 'Maket', note: 'gips maket — hammasi oq, yumshoq soya, daraxtlar oq sharchalar',
    bg: '#f3f1ec', ctx: { top: '#fbfaf7', side: '#ebe9e3', side2: '#dedbd3', line: '#dcd9d1' },
    proj: { top: '#fdfcfa', side: '#ede9e1', side2: '#dfdad0', line: '#e2ded5' },
    tree: '#f1efe9', shadow: 0.16, win: null, fog: 1, silet: { proj: 1.5, inner: 0.6, ctx: 0.5 }, sel: SEL },
  { id: 'karton', name: 'Karton', note: 'kraft karton — atrof och va tumanda, loyiha to‘q kraft, daraxtlar qog‘oz sharchalar',
    bg: '#e8dcc4', ctx: { top: '#efe6d3', side: '#e2d6bd', side2: '#d8cbaf', line: '#cdbd9c' },
    proj: { top: '#f2e9d6', side: '#d9c7a4', side2: '#c6b188', line: '#8b7355' },
    tree: '#ddd2b8', shadow: 0.20, win: { c: '#8b7355', op: 0.35 }, fog: 1, silet: { proj: 1.7, inner: 0.6, ctx: 0.5 }, sel: SEL },
  { id: 'shtrix', name: 'Shtrix', note: 'qora-oq chizma — bosma va hisobot uchun',
    bg: '#ffffff', ctx: { top: '#ffffff', side: '#ffffff', side2: '#ffffff', line: '#6b6965' },
    proj: { top: '#ffffff', side: '#ffffff', side2: '#ffffff', line: '#141414' },
    tree: '#ffffff', shadow: 0, win: null, fog: 0.7, silet: { proj: 1.5, inner: 0.6, ctx: 0.5 }, sel: SEL },
  { id: 'studiya', name: 'Studiya', note: 'qora qog‘oz, loyiha iliq och kulrang — tungi rejim va taqdimot',
    bg: '#15181c', ctx: { top: '#262b31', side: '#2d333a', side2: '#22272c', line: '#3a4148' },
    proj: { top: '#dedad2', side: '#c9c5bd', side2: '#b6b2aa', line: '#8e8a82' },
    tree: '#2f4a3a', shadow: 0.25, win: { c: '#8e8a82', op: 0.5 }, fog: 0.9, silet: { proj: 1, inner: 0.6, ctx: 0.5 }, sel: '#8ad1b6', dark: true },
];

export const STYLE2 = Object.fromEntries(STYLES2.map(s => [s.id, s])) as Record<SceneStyle2, StyleDef>;

/** Eski sahna uslubi (`localStorage['mr-style']`) → yangisi; noma’lum — Yengil. Varaq uslublari bunga kirmaydi. */
export function migrateStyle(old: string | null | undefined): SceneStyle2 {
  if (old && old in STYLE2) return old as SceneStyle2;
  switch (old) {
    case 'albom': case 'minimal': return 'yengil';
    case 'arctic': return 'maket';
    case 'funksiya': case 'rangli': return 'zona';
    default: return 'yengil';
  }
}

/** Nisbiy yorqinlik (sRGB → chiziqli, WCAG) — ton qoidasi sinovi uchun */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
