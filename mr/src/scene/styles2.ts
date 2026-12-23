/**
 * 07.12 — sahnaning yangi uslublari (topshiriq `claude/topshiriq-renderer-uslublar-07-12.md`, 2-bo‘lim; egasi 06.12–07.12).
 * 6 asosiy + Shtrix + Studiya (tungi). Sinka — olib tashlandi («ko‘zni charchatadi»).
 * Eski `styles.ts` (albom, rangli, arctic, funksiya, minimal) — o‘zgarmaydi: varaqlardagi akso uslublari aynan shular bilan chiziladi
 * (egasi 07.12: «varaqda hozirgi uslublar saqlansin, bular qo‘shimcha»). Bu jadval R1 da `applyStyle` ga ulanadi.
 * Qiymatlar — kanvas doskalaridagi boshlang‘ich qiymatlar; Rohatda ko‘z bilan tasdiqlanadi va faqat shu faylda o‘zgartiriladi.
 * Umumiy qoida (Uslub-tuzatish doskasi): atrof = fon + 1 pog‘ona, loyiha = fon − 3 pog‘ona, tuman = fon rangi; rang faqat ma’noli.
 */
import type { FinePal } from './nozik';

export type SceneStyle2 = 'yengil' | 'zona' | 'funksiya' | 'aksent' | 'fasad' | 'maket' | 'karton' | 'shtrix' | 'studiya' | 'oqmaket' | 'nozik';

/** Bino rangi: tom, chap yon, o‘ng yon, qirra chizig‘i */
export interface Tone { top: string; side: string; side2: string; line: string }

export interface StyleDef {
  id: SceneStyle2;
  name: string;
  /** tarjima kaliti — nom lugʻatda boshqa maʼnoda band boʻlsa («Yengil» — yengil avtomobil, «Shtrix» — chiziq turi) */
  tkey?: string;
  note: string;
  /** fon (tuman rangi ham shu) */
  bg: string;
  /** loyiha hududining yer sathi qogʻozi (hovli, daha, loyiha koʻchalari), boʻlmasa — fon. Karton: sal oqroq — atrofdan ajralsin (egasi 07.12) */
  site?: string;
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
  /** Funksiya: loyiha binolari funksiya rangida (shablon palitrasi), har qavat chizigʻi; daha yeri och (08.12, egasi) */
  fn?: boolean;
  /** Aksent: tanlangan daha yuzalari (och ko‘k — indigo emas) */
  accent?: Tone;
  /** sodda hajm: deraza, balkon, geometrik fasad yoʻq — faqat qavat chiziqlari (Aksent, 08.12 egasi) */
  simple?: boolean;
  /** Nozik (22.12, `nozik.ts`): siyoh konturlar, doira daraxtlar, devorda nozik derazalar, tomda qavat soni — yer qatlamlari shu ranglarda */
  fine?: FinePal;
}

const SEL = '#2a6fb0';
const LIGHT_CTX: Tone = { top: '#f4f3ef', side: '#ecebe6', side2: '#e3e2dc', line: '#cfccc4' };

export const STYLES2: StyleDef[] = [
  // 22.12 (egasi: telefon va planshet prototipidagi oq Master reja chizmasi — «daraxtlar, yoʻllar, koʻchalar, binolar, konturlari juda nozik»):
  // kulrang qogʻoz ustida oq hudud, siyoh chiziq, rang faqat yashil, suv va maydonchada
  { id: 'nozik', name: 'Nozik', tkey: 'Nozik (sahna uslubi)', note: 'oq varaqda siyoh chizma: ingichka konturlar, doira daraxtlar, tomda qavat soni',
    bg: '#f3f2ee', site: '#ffffff', ctx: { top: '#fbfaf8', side: '#f3f2ee', side2: '#eae9e4', line: '#d3d0c8' },
    proj: { top: '#ffffff', side: '#ffffff', side2: '#e2e1dc', line: '#141414' },
    tree: '#d3e3cb', shadow: 0.10, win: null, fog: 1, silet: { proj: 1.05, inner: 0.5, ctx: 0.5 }, sel: SEL, simple: true,
    fine: { ink: '#141414', shade: '#e2e1dc', plate: '#ffffff', plateSide: '#e9e8e4',
      road: '#f1f0ed', walk: '#fafaf8', mark: '#a3a19c', strip: '#e6eee1', velo: '#f5ece6', bus: '#ece9e4',
      pave: '#f8f7f4', lawn: '#e6eee1', path: '#fcfcfa', grid: '#e0ead9',
      play: '#f4e3d9', sport: '#cfe0c8', misc: '#efece4', water: '#cfe6ea',
      tree: '#d3e3cb', treeLine: '#4f8a3a', treeOld: '#bcd3b0', red: '#dba59c' } },
  { id: 'yengil', name: 'Yengil', tkey: 'Yengil (sahna uslubi)', note: 'ish rejimi — ingichka chiziq, deyarli soyasiz, atrof juda och',
    bg: '#fafaf8', ctx: { top: '#f3f2ee', side: '#e9e8e3', side2: '#e1e0da', line: '#c9c6bf' },
    proj: { top: '#ffffff', side: '#f3f2ee', side2: '#e8e7e2', line: '#7d7a73' },
    tree: '#e3e8dc', shadow: 0.10, win: { c: '#9a978f', op: 0.45 }, fog: 1, silet: { proj: 1, inner: 0.6, ctx: 0.5 }, sel: SEL },
  { id: 'zona', name: 'Zona', note: 'daha funksiyasi rangda, binolar oq',
    bg: '#fafaf8', ctx: { top: '#f3f2ee', side: '#e9e8e3', side2: '#e1e0da', line: '#c9c6bf' },
    proj: { top: '#ffffff', side: '#f1efe9', side2: '#e4e2db', line: '#8a877f' },
    tree: '#cfdcc3', shadow: 0.14, win: null, fog: 1, silet: { proj: 1, inner: 0.6, ctx: 0.5 }, sel: SEL,
    zone: { turar: '#e9c9a8', aralash: '#d8c3dc', maktab: '#f3dc8f', yashil: '#c8dcb5' } },
  // 08.12 (egasi: «Funksiya» qaytsin): zonalar och, binolar funksiya rangida, qavatlar chiziq bilan ajratilgan — eski «Funksional» asosida
  { id: 'funksiya', name: 'Funksiya', tkey: 'Funksiya (sahna uslubi)', note: 'binolar funksiya rangida, qavatlar chiziq bilan, zonalar och',
    bg: '#fafaf8', ctx: LIGHT_CTX, proj: { top: '#f4f2ee', side: '#e9e6e0', side2: '#dfdbd3', line: '#6b6660' },
    tree: '#cbd9bf', shadow: 0.14, win: null, fog: 1, silet: { proj: 1.2, inner: 0.6, ctx: 0.5 }, sel: SEL, fn: true },
  // 08.12 (egasi: «ushlangan model yorqinroq koʻrinmayapti»): tanlov rangi toʻyinganroq (hali ham och, indigo emas) va butun binoga
  { id: 'aksent', name: 'Aksent', note: 'hammasi oq-kulrang, tanlangan daha och koʻk va qalin silet',
    bg: '#fafaf8', ctx: LIGHT_CTX, proj: { top: '#ffffff', side: '#f1f0ec', side2: '#e6e5e0', line: '#7d7a73' },   // 08.12: qavat chiziqlari koʻrinsin (Yengil bilan bir xil)
    tree: '#edf0e8', shadow: 0.10, win: null, fog: 1, silet: { proj: 2.2, inner: 0.6, ctx: 0.5 }, sel: SEL,
    accent: { top: '#b3d4f5', side: '#9cc5ef', side2: '#8fbdec', line: SEL }, simple: true },
  { id: 'fasad', name: 'Fasad', note: 'loyiha binolari material rangida, atrof oq',
    bg: '#fafaf8', ctx: LIGHT_CTX, proj: { top: '#efe7d9', side: '#e3d9c8', side2: '#d4c9b6', line: '#6b6660' },
    tree: '#b7c9a7', shadow: 0.18, win: { c: '#5a4a3e', op: 0.35 }, fog: 0.85, silet: { proj: 1, inner: 0.6, ctx: 0.5 }, sel: SEL,
    mat: { gisht: ['#c78a6c', '#b87a5e', '#a66b50'], suvoq: ['#efe7d9', '#e3d9c8', '#d4c9b6'], beton: ['#c9c5bd', '#b8b4ab', '#a6a299'], yogoch: ['#d7b58a', '#c6a377', '#b39266'] } },
  { id: 'maket', name: 'Maket', note: 'gips maket — hammasi oq, yumshoq soya, daraxtlar oq sharchalar',
    bg: '#f3f1ec', ctx: { top: '#f3f1ec', side: '#e4e1da', side2: '#d8d4cb', line: '#d6d2c9' },   // 08.12: atrof — fon tusida, loyiha oqi ajralsin
    proj: { top: '#fdfcfa', side: '#ede9e1', side2: '#dfdad0', line: '#e2ded5' },
    tree: '#f1efe9', shadow: 0.16, win: null, fog: 1, silet: { proj: 1.5, inner: 0.6, ctx: 0.5 }, sel: SEL },
  // 08.12 (egasi: «kartonda atrof sariq, bizning obyektlar oqroq boʻlsin»): atrof — kraft (fonga yaqin, tumanda), loyiha — oq karton
  { id: 'karton', name: 'Karton', note: 'kraft karton — atrof kraft va tumanda, loyiha oq karton, daraxtlar qogʻoz sharchalar',
    bg: '#e8dcc4', site: '#f3ecdd', ctx: { top: '#e6d8bc', side: '#d9c9a9', side2: '#cfbe9c', line: '#c2ae8a' },
    proj: { top: '#fffcf5', side: '#f1e8d6', side2: '#e4d7bf', line: '#8b7355' },
    tree: '#ddd2b8', shadow: 0.20, win: { c: '#8b7355', op: 0.35 }, fog: 1, silet: { proj: 1.7, inner: 0.6, ctx: 0.5 }, sel: SEL },
  { id: 'shtrix', name: 'Shtrix', tkey: 'Shtrix (sahna uslubi)', note: 'qora-oq chizma — bosma va hisobot uchun',
    bg: '#ffffff', ctx: { top: '#ffffff', side: '#ffffff', side2: '#ffffff', line: '#6b6965' },
    proj: { top: '#ffffff', side: '#ffffff', side2: '#ffffff', line: '#141414' },
    tree: '#ffffff', shadow: 0, win: null, fog: 0.7, silet: { proj: 1.5, inner: 0.6, ctx: 0.5 }, sel: SEL },
  { id: 'studiya', name: 'Studiya', note: 'qora qogʻoz, loyiha iliq och kulrang — tungi rejim va taqdimot',
    bg: '#15181c', ctx: { top: '#262b31', side: '#2d333a', side2: '#22272c', line: '#3a4148' },
    proj: { top: '#dedad2', side: '#c9c5bd', side2: '#b6b2aa', line: '#8e8a82' },
    tree: '#2f4a3a', shadow: 0.25, win: { c: '#8e8a82', op: 0.5 }, fog: 0.9, silet: { proj: 1, inner: 0.6, ctx: 0.5 }, sel: '#8ad1b6', dark: true },
  // 09.12 (egasi: Hektar soddaligi — hektar-goyalar-09-12): oq maket stol ustida — iliq kulrang bo‘shliq, sof oq binolar
  // (atrof ham, loyiha ham oq; loyiha qirrasi to‘qroq), och (ochroq) yashil daraxt, aniq yumshoq soya; rang faqat ma’noga (kadastr, tanlov)
  { id: 'oqmaket', name: 'Oq maket', note: 'oq maket stol ustida — rang faqat maʼlumotga: kadastr qizil, tanlov koʻk, daraxt och yashil',
    bg: '#eeece8', site: '#f8f7f4', ctx: { top: '#ffffff', side: '#f4f2ee', side2: '#e6e3de', line: '#c4c0b8' },
    proj: { top: '#ffffff', side: '#f6f4f0', side2: '#e8e5df', line: '#8a867e' },
    tree: '#c2d4c3', shadow: 0.24, win: null, fog: 0.8, silet: { proj: 1.4, inner: 0.6, ctx: 0.5 }, sel: '#425ff6', simple: true },
];

export const STYLE2 = Object.fromEntries(STYLES2.map(s => [s.id, s])) as Record<SceneStyle2, StyleDef>;

/** Eski sahna uslubi (`localStorage['mr-style']`) → yangisi; noma’lum — Yengil. Varaq uslublari bunga kirmaydi. */
export function migrateStyle(old: string | null | undefined): SceneStyle2 {
  if (old && old in STYLE2) return old as SceneStyle2;
  switch (old) {
    case 'albom': case 'minimal': return 'yengil';
    case 'arctic': return 'maket';
    case 'rangli': return 'zona';
    default: return 'yengil';
  }
}

/** Sukut uslubi (egasi qarori, 22.12): Master reja «Nozik»da ochiladi, qolgan uslublar «Uslub» tugmasida */
export const STYLE_DEFAULT: SceneStyle2 = 'nozik';
/** Koʻchish belgisi (`localStorage['mr-style-v']`): yozilgan boʻlsa — saqlangan uslub foydalanuvchining oʻz tanlovi */
export const STYLE_V = '2';
/**
 * Saqlangan uslub → ochiladigan uslub. 22.12 gacha sukut «Yengil» edi va tanlanmagan boʻlsa ham saqlanardi, shuning uchun belgisiz «Yengil»
 * (va undan oldingi sukutlar) bir marta yangi sukutga oʻtadi; Zona, Karton kabi ongli tanlov qoladi.
 */
export function startStyle(saved: string | null | undefined, v: string | null | undefined): SceneStyle2 {
  const s = migrateStyle(saved); return v !== STYLE_V && s === 'yengil' ? STYLE_DEFAULT : s;
}

/** Nisbiy yorqinlik (sRGB → chiziqli, WCAG) — ton qoidasi sinovi uchun */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/* ---------- R1 (07.12): yangi uslubni sahnaga qo‘llash ---------- */

/**
 * Yangi uslubning eski asosi: obyektlar tuzilishi (oq maket — derazasiz, oq hovlilar; Fasad — material va fasad teksturasi;
 * Shtrix — qora chiziq) shu eski uslubdan quriladi, ranglar ustidan `tone` / `toneBld` bilan o‘tkaziladi.
 * Eski uslublar o‘zi o‘zgarmaydi — varaq aksonometriyasi aynan ular bilan chiziladi.
 */
export const LOOK_BASE: Record<SceneStyle2, 'albom' | 'arctic' | 'minimal' | 'funksiya'> = {
  yengil: 'arctic', zona: 'arctic', funksiya: 'funksiya', aksent: 'arctic', fasad: 'albom', maket: 'arctic', karton: 'arctic', shtrix: 'minimal', studiya: 'arctic', oqmaket: 'arctic', nozik: 'arctic',
};
/** Oq maket (`arctic`) foni — tonlash shunga nisbatan (Yengil foni ham shu: rang o‘zgarmaydi) */
export const BASE_BG = 0xfafaf8;
export const hexN = (s: string): number => parseInt(s.slice(1), 16);
const ch = (c: number): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const pack = (r: number, g: number, b: number): number => {
  const q = (x: number) => Math.max(0, Math.min(255, Math.round(x)));
  return (q(r) << 16) | (q(g) << 8) | q(b);
};
function toHsl(c: number): [number, number, number] {
  const [r, g, b] = ch(c).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)), h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function fromHsl(h: number, s: number, l: number): number {
  const k = (n: number) => (n + h * 12) % 12, a = s * Math.min(l, 1 - l), f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return pack(f(0) * 255, f(8) * 255, f(4) * 255);
}
/** To‘yingan o‘rta tonli rang — ma’noli (uchastka chizig‘i, tanlov, kirish, cheklov, suv bosishi): uslub uni o‘zgartirmaydi */
export const meaningful = (c: number): boolean => { const [, s, l] = toHsl(c); return s > 0.42 && l > 0.18 && l < 0.82; };
/** Ikki rang orasida (t = 0 → a, 1 → b) */
export const mixHex = (a: number, b: number, t: number): number => { const A = ch(a), B = ch(b); return pack(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); };

/**
 * 23.12: «Nozik»da yuklangan qatlamlar (shahar bosh rejasi, kadastr) rangi. Xizmatdan toʻq keladi (#4CE600 kabi) va oq chizmani bosib
 * ketadi: tusi qoladi, toʻyinganligi pasayadi va qogʻozga yaqinlashadi (t = 1 — qogʻozning oʻzi).
 */
export const paleHex = (c: number, paper: number, t = 0.66): number => { const [h, s, l] = toHsl(c); return mixHex(fromHsl(h, s * 0.55, l), paper, t); };
/** Yuklangan qatlam (bosh reja, kadastr) qaysi qogʻozga suyultiriladi: «Nozik» — oq, «Studiya» — qora; boshqa uslublarda asl rangi */
export const ulPaper = (L: StyleDef | null | undefined): number | null => (L?.fine || L?.dark ? hexN(L.bg) : null);

/**
 * Yer sathidagi obyektlar va atrof: oq maket rangini uslub qog‘oziga o‘tkazish.
 * Och uslublar — qog‘oz rangiga ko‘paytirish (oq → fon, kulrang → fon rangidagi kulrang); Studiya — yorqinlik teskari:
 * oq → fondan bir pog‘ona och, to‘qroq → ochroq, rang tusi saqlanadi, to‘yinganlik pasayadi. Ma’noli ranglar — o‘zgarmaydi.
 */
export function tone(L: StyleDef, c: number, paper: string = L.bg): number {
  if (meaningful(c)) return c;
  if (L.dark) {   // kulrang tonlar — fon tusida (sovuq), rangli (maysa, suv) — o‘z tusida, xiraroq
    const [h, s, l] = toHsl(c), [bh, bs, bl] = toHsl(hexN(L.bg)), v = ch(c), grey = s < 0.2 || Math.max(...v) - Math.min(...v) < 20;   // 09.12: deyarli oq iliq kulrang (relyef f7f6f3: HSL s=0,2) ham kulrang — aks holda Studiyada jigarrang yer
    return fromHsl(grey ? bh : h, grey ? bs : s * 0.45, Math.min(0.9, bl + 0.025 + (1 - l) * 0.55));
  }
  const bg = ch(hexN(paper)), b0 = ch(BASE_BG), v = ch(c);
  return pack(v[0] * bg[0] / b0[0], v[1] * bg[1] / b0[1], v[2] * bg[2] / b0[2]);
}
/** Loyiha binosining qolgan qismlari (qiya tom, parapet, balkon, quyosh himoyasi): loyiha tonining yon rangiga ko‘paytirish */
export function toneBld(L: StyleDef, c: number): number {
  if (meaningful(c)) return c;
  const t = ch(hexN(L.proj.top)), v = ch(c);
  return pack(v[0] * t[0] / 255, v[1] * t[1] / 255, v[2] * t[2] / 255);
}
/** Zona: daha yeri rangi funksiya bo‘yicha (turar · aralash · maktab · yashil); qolganlari — funksiya rangining pastel toni */
export function zoneHex(L: StyleDef, use: string | undefined, fallback: number): number {
  const z = L.zone; if (!z) return fallback;
  const k = use === 'turar' || use === 'yakka' ? 'turar' : use === 'aralash' ? 'aralash' : use === 'maktab' || use === 'mtm' ? 'maktab'
    : use === 'yashil' || use === 'himoya' || use === 'maydon' || use === 'sport' ? 'yashil' : null;
  return k ? hexN(z[k]) : mixHex(fallback, hexN(L.bg), 0.45);
}
