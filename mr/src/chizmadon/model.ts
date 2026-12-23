import { safeSvg, safeSrc, safeAttr, safeId } from './safe';
/**
 * Chizmadon (oldin «Albom», maket.html) — erkin taqdimot va diagramma muharriri. Qaror 2026-10-17: CH-Yagona —
 * Muharrir (A) + Albom (B) + Diagramma (C) bitta oynada. Hujjat loyiha bilan birga saqlanadi (Project.chizmadon).
 * Birliklar: koordinata, oʻlcham, chiziq qalinligi — mm (varaq tizimida, chap-yuqori burchak 0,0); shrift — pt.
 * Bu modul faqat maʼlumot tuzilmasi va tozalash (ochilganda yaroqsiz maydonlar sukut bilan toʻldiriladi).
 */

export type ChPaper = 'A4' | 'A3' | 'A2' | 'A1' | 'A0' | 'A0+' | 'custom';
export const PAPER_MM: Record<Exclude<ChPaper, 'custom'>, [number, number]> = { A4: [297, 210], A3: [420, 297], A2: [594, 420], A1: [841, 594], A0: [1189, 841], 'A0+': [1609, 1189] };

export type ElType = 'text' | 'line' | 'arrow' | 'pen' | 'rect' | 'ellipse' | 'poly' | 'flow' | 'zone' | 'icon' | 'row' | 'image' | 'map' | 'legend' | 'table';
export type Dash = 'solid' | 'dash' | 'long' | 'dot' | 'dashdot' | 'dash2dot';
export type FlowBand = 'lenta' | 'toliq' | 'kontur' | 'nuqta' | 'punktir';
export type IconLook = 'doira' | 'pin' | 'belgi' | 'tolqin';
export type Head = 'none' | 'end' | 'both';

export interface ChStyle {
  stroke?: string; fill?: string; width?: number; dash?: Dash; opacity?: number;
  /** zona: yumshoq chegara kengligi, mm */
  halo?: number;
  /** oʻq / yoʻnalish oʻqi */
  head?: Head; smooth?: boolean; band?: FlowBand;
  /** matn */
  font?: string; size?: number; bold?: boolean; italic?: boolean; align?: 'start' | 'middle' | 'end'; lh?: number; kind?: 'sarlavha' | 'matn' | 'izoh' | 'raqam';
  /** harakatlanish ierarxiyasi bezagi */
  deco?: 'none' | 'rail' | 'stations' | 'casing';
  /** xavf belgisi (qizil rang faqat shunday elementlarda — tekshiruv 6) */
  risk?: boolean;
  /** xarita oynasi: shimol strelkasi va masshtab chizgʻichi (sukut — yoqilgan, maʼlumot boʻlsa) */
  north?: boolean; bar?: boolean;
}

export interface ChEl {
  id: string; t: ElType; layer: string;
  /** chiziqli shakllar: nuqtalar (mm) */
  pts?: [number, number][];
  /** toʻrtburchakli shakllar: chap-yuqori va oʻlcham (mm) */
  x?: number; y?: number; w?: number; h?: number;
  rot?: number; flipX?: boolean; flipY?: boolean;
  text?: string;
  /** belgi (icon) id si va koʻrinishi; qator (row) turi */
  icon?: string; look?: IconLook;
  row?: { kind: 'tree' | 'people' | 'dot' | 'icon'; gap: number; size: number; tree?: string; icon?: string };
  /** rasm: data URL; xarita oynasi: ichki SVG (mm) va uning koʻrinadigan qismi */
  src?: string; svg?: string; vb?: [number, number, number, number];
  /** xarita oynasi masshtabi: 1:N (asl oʻlchamda); oʻlcham oʻzgarsa — N × asl / joriy */
  scale?: number; natW?: number;
  /** xarita oynasi: shimol yoʻnalishi, ° (0 — tepaga, soat strelkasi boʻyicha) */
  north?: number;
  /** jadval: qatorlar (birinchisi — sarlavha) */
  rows?: string[][];
  /** nom (shartli belgilar va qatlamlar uchun) va namuna (preset) id si */
  name?: string; preset?: string;
  group?: string;
  style: ChStyle;
  /** maket varagʻidagi bogʻlanish (bitta oyna): material katagiga yoki varaqqa — bind.ts */
  a?: ChBind;
}
export interface ChRect { x: number; y: number; w: number; h: number }
/**
 * Bogʻlanish: el — material id si (uning katagiga), null — varaqqa (pi — varaq raqami). r0 — chizilgan (yoki oxirgi tahrir) paytdagi
 * katak / varaq toʻrtburchagi, mm. lock — tahrirdan keyin ham bogʻlanish turi oʻzgarmaydi.
 */
export interface ChBind { el: string | null; pi: number; r0: ChRect | null; lock?: boolean }
/** Material sozlamasi (Loyihadan): koʻrinishi, rangi, oʻlchami, sarlavhasi va qoʻlda tahrirlangan matni */
export interface ChMatSet { visible?: boolean; accent?: string | null; scale?: number; title?: string; text?: string | null; /** 19-band (3): oʻz rasmi bilan almashtirilgan (data URL) */ src?: string;
  /** Chizmadon tahlili (25.10, 3-bosqich): katak ichidagi koʻrinish — kattalashtirish (z ≥ 1) va markaz siljishi (asosiy koʻrinish ulushida, ±0,5) */
  view?: ChView;
  /** qavat rejasi masshtabi (1:N; GOST 2.302 qatoridan), yoʻq — avtomatik */
  ms?: number }
export const PLAN_SCALES = [50, 75, 100, 200, 400];
export interface ChView { z: number; cx: number; cy: number }
/** Koʻrinishni chegaralash: z 1…8, siljish ±0,5 */
export const clampView = (v: ChView): ChView => ({ z: Math.max(1, Math.min(8, v.z)), cx: Math.max(-0.5, Math.min(0.5, v.cx)), cy: Math.max(-0.5, Math.min(0.5, v.cy)) });
/** Avtomatik albom: maket oilasi, format, uslub, hudud, majburlangan varaq turlari, sudrab qoʻyishlar */
export interface ChAuto {
  fam: string; fmt: Record<string, string>; pal: string;
  /** c74: Master reja rejalarining grafika shabloni (core/gstyle; yoʻq — «joriy») */
  gstyle?: string;
  /** «Mening uslubim»: asos palitra va oʻzgartirilgan ranglar */
  custom: { base: string; over: Record<string, string> } | null;
  site: { lat: number; lon: number } | null;
  force: Record<number, string>;
  ov: { a: string; pi: number; k: number }[];
  mats: Record<string, ChMatSet>;
  view: 'one' | 'all'; slots: boolean; started: boolean;
  sec: Record<string, boolean>;
  /** 19-band (3): maket varaqlari matnlari — albom boʻyicha (loyiha satri, shtamp, shifr, TIK satri, manba); boʻsh — avtomatik */
  txt: ChTxt;
  /** varaq sarlavhasi (varaq raqami boʻyicha) va boʻlim varagʻi matnlari */
  ttl: Record<number, string>;
  chap: Record<number, { n?: string; t?: string; note?: string }>;
  /** yashirilganlar: shtamp, shifr, yuqori va pastki kolontitul */
  hide: { stamp?: boolean; shifr?: boolean; head?: boolean; foot?: boolean };
  /** 22.12: albom tarkibi versiyasi (darajalar.ts TARKIB_V); eski albomda yoʻq — 0 */
  tv?: number;
}
export interface ChTxt { proj?: string; stamp?: string; shifr?: string; tik?: string; src?: string }

export interface ChLayer { id: string; name: string; visible: boolean; locked: boolean }
export interface ChPage { id: string; name: string; paper: ChPaper; landscape: boolean; w?: number; h?: number; layers: ChLayer[]; els: ChEl[]; tpl?: string }
/** «Loyihadan» — boshqa oynalardan yuborilgan xarita, varaq va rasmlar (bir marta bosish — varaqqa qoʻyiladi) */
export interface ChInbox { id: string; name: string; kind: 'sheet' | 'scene' | 'plan'; svg?: string; vb?: [number, number, number, number]; src?: string; w: number; h: number; scale?: number; north?: number; /** 18.11: boshqa xizmatdan kelgan tayyor varaq (oʻz ramkasi bilan) */ page?: boolean; at: string; /** kirishda: qoʻshimcha varaqlar (albom) */ more?: Omit<ChInbox, 'id' | 'at' | 'more'>[] }
export interface ChUi { left: boolean; right: boolean; leftTab: 'varaq' | 'qatlam' | 'kutubxona'; rightTab: 'element' | 'tekshiruv'; libTab: 'belgi' | 'daraxt' | 'yol' | 'rang'; lockL: boolean; lockR: boolean }
/** qalam belgisi: varaq kaliti, izoh raqami, rangi va chiziqlari (varaq ulushida) */
export interface Belgi { k: string; c: number; r: string; s: [number, number][][] }
export interface ChDoc {
  /** 2 — bitta oyna: avtomatik maket varaqlari (auto) + qoʻlda chizilganlar (hand) + erkin varaqlar (pages) */
  v: 1 | 2; title: string;
  /** erkin varaqlar (eski albom varaqlari va namunalar) — maket varaqlaridan keyin turadi */
  pages: ChPage[];
  /** joriy varaq: 0…(maket varaqlari − 1) — maket, keyin — erkin varaqlar */
  cur: number;
  auto: ChAuto;
  /** maket varaqlaridagi qoʻlda chizilganlar (bogʻlanish bilan) va ularning qatlamlari */
  hand: ChEl[]; handLayers: ChLayer[];
  palette: string;
  album: { stamp: boolean; numbering: boolean; toc: boolean; author: string };
  inbox: ChInbox[];
  ui: ChUi;
  /** 23.12: telefon va planshetda koʻrib chiqish (qurilma/): koʻrilgan varaqlar kaliti va qalam belgilari (c — izoh raqami) */
  kor?: { v: string[]; q: Belgi[] };
}

let seq = 0;
export const cid = (p = 'e') => `${p}${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export const pageSize = (p: Pick<ChPage, 'paper' | 'landscape' | 'w' | 'h'>): [number, number] => {
  if (p.paper === 'custom') return [Math.max(50, p.w ?? 420), Math.max(50, p.h ?? 297)];
  const [a, b] = PAPER_MM[p.paper]; return p.landscape ? [a, b] : [b, a];
};

export const defaultLayers = (): ChLayer[] => [
  { id: cid('l'), name: 'Asos', visible: true, locked: false },
  { id: cid('l'), name: 'Tahlil', visible: true, locked: false },
  { id: cid('l'), name: 'Yozuvlar', visible: true, locked: false },
];
export function blankPage(name = 'Varaq', paper: ChPaper = 'A3', landscape = true): ChPage {
  return { id: cid('p'), name, paper, landscape, layers: defaultLayers(), els: [] };
}
/** 05.12 (egasi): «bitta varaqqa bitta reja» — yangi albom sukut boʻyicha «Loyiha albomi» (har chizma alohida varaqda, katta) */
export const blankAuto = (): ChAuto => ({ fam: 'la', fmt: {}, pal: 'arch', custom: null, site: null, force: {}, ov: [], mats: {}, view: 'one', slots: false, started: false, sec: { loyiha: true, varaq: true, qatlam: false, uslub: false, hudud: false, kutubxona: false }, txt: {}, ttl: {}, chap: {}, hide: {} });
export function blankDoc(title = ''): ChDoc {
  return {
    v: 2, title, pages: [], cur: 0, auto: blankAuto(), hand: [], handLayers: defaultLayers(), palette: 'asosiy',
    album: { stamp: true, numbering: true, toc: false, author: '' }, inbox: [],
    ui: { left: true, right: true, leftTab: 'varaq', rightTab: 'element', libTab: 'belgi', lockL: false, lockR: false },
  };
}

const num = (v: unknown, d: number, lo = -1e6, hi = 1e6) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const str = (v: unknown, d = '', max = 20000) => (typeof v === 'string' ? v.slice(0, max) : d);
const pt = (p: unknown): [number, number] | null => (Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? [Number(p[0]), Number(p[1])] : null);
const TYPES: ElType[] = ['text', 'line', 'arrow', 'pen', 'rect', 'ellipse', 'poly', 'flow', 'zone', 'icon', 'row', 'image', 'map', 'legend', 'table'];

const rect = (r: any): ChRect | null => (r && typeof r === 'object' && [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.w > 0 && r.h > 0 ? { x: r.x, y: r.y, w: r.w, h: r.h } : null);
/** uslub: son va mantiqiy qiymatlar; satrlar faqat atributga xavfsiz boʻlsa (G2) */
function normStyle(st: unknown): ChStyle {
  if (!st || typeof st !== 'object') return {};
  return Object.fromEntries(Object.entries(st as Record<string, unknown>).filter(([k, v]) => /^\w{1,30}$/.test(k) && (typeof v === 'number' ? Number.isFinite(v) : typeof v === 'boolean' || v === null || (typeof v === 'string' && safeAttr(v))))) as ChStyle;
}
function normEls(arr: unknown, layers: ChLayer[]): ChEl[] {
  const lids = new Set(layers.map(l => l.id));
  return (Array.isArray(arr) ? arr : []).slice(0, 5000).map((e: any): ChEl | null => {
    if (!e || typeof e !== 'object' || !TYPES.includes(e.t)) return null;
    const el: ChEl = { id: safeId(e.id) ? e.id : cid(), t: e.t, layer: lids.has(e.layer) ? e.layer : layers[0].id, style: normStyle(e.style) };
    if (Array.isArray(e.pts)) el.pts = e.pts.map(pt).filter(Boolean).slice(0, 4000) as [number, number][];
    for (const k of ['x', 'y', 'w', 'h', 'rot', 'scale', 'natW', 'north'] as const) if (typeof e[k] === 'number' && Number.isFinite(e[k])) el[k] = e[k];
    for (const k of ['text', 'icon', 'name', 'preset', 'group'] as const) if (typeof e[k] === 'string') el[k] = e[k];
    const src = safeSrc(e.src); if (src) el.src = src;
    if (typeof e.svg === 'string') el.svg = safeSvg(e.svg);
    if (typeof e.look === 'string' && /^[a-z]{1,20}$/.test(e.look)) el.look = e.look; if (e.flipX) el.flipX = true; if (e.flipY) el.flipY = true;
    if (e.row && typeof e.row === 'object') el.row = { kind: e.row.kind ?? 'tree', gap: num(e.row.gap, 8, 0.5, 500), size: num(e.row.size, 5, 0.5, 200), tree: e.row.tree, icon: e.row.icon };
    if (Array.isArray(e.vb) && e.vb.length === 4) el.vb = e.vb.map(Number) as ChEl['vb'];
    if (Array.isArray(e.rows)) el.rows = e.rows.slice(0, 200).map((r: any) => (Array.isArray(r) ? r.slice(0, 20).map((c: any) => String(c ?? '')) : []));
    if (e.a && typeof e.a === 'object') el.a = { el: typeof e.a.el === 'string' ? e.a.el : null, pi: Math.max(0, Math.round(num(e.a.pi, 0, 0, 500))), r0: rect(e.a.r0), ...(e.a.lock ? { lock: true } : {}) };
    return el;
  }).filter(Boolean) as ChEl[];
}
function normLayers(arr: unknown): ChLayer[] {
  const layers: ChLayer[] = (Array.isArray(arr) ? arr : []).filter((l: any) => l && typeof l.id === 'string').slice(0, 50)
    .map((l: any) => ({ id: safeId(l.id) ? l.id : cid('l'), name: str(l.name, 'Qatlam', 80), visible: l.visible !== false, locked: !!l.locked }));
  return layers.length ? layers : defaultLayers();
}
function normAuto(x: any): ChAuto {
  const a = blankAuto(); if (!x || typeof x !== 'object') return a;
  if (typeof x.fam === 'string') a.fam = x.fam.slice(0, 20);
  if (x.fmt && typeof x.fmt === 'object') for (const [k, v] of Object.entries(x.fmt)) if (typeof v === 'string') a.fmt[k.slice(0, 20)] = v.slice(0, 20);
  if (typeof x.pal === 'string') a.pal = x.pal.slice(0, 20);
  if (typeof x.gstyle === 'string' && x.gstyle !== 'joriy') a.gstyle = x.gstyle.slice(0, 20);
  if (x.custom && typeof x.custom === 'object' && typeof x.custom.base === 'string') a.custom = { base: x.custom.base, over: Object.fromEntries(Object.entries(x.custom.over ?? {}).filter(([, v]) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v as string))) as Record<string, string> };
  if (x.site && Number.isFinite(x.site.lat) && Number.isFinite(x.site.lon)) a.site = { lat: num(x.site.lat, 41.3, -85, 85), lon: num(x.site.lon, 69.3, -180, 180) };
  if (x.force && typeof x.force === 'object') for (const [k, v] of Object.entries(x.force)) if (typeof v === 'string' && /^\d+$/.test(k)) a.force[+k] = v;
  if (Array.isArray(x.ov)) a.ov = x.ov.filter((o: any) => o && typeof o.a === 'string' && Number.isInteger(o.pi) && Number.isInteger(o.k)).slice(0, 200).map((o: any) => ({ a: o.a, pi: o.pi, k: o.k }));
  if (x.mats && typeof x.mats === 'object') for (const [k, v] of Object.entries(x.mats as Record<string, any>)) if (v && typeof v === 'object') a.mats[k] = {
    ...(typeof v.visible === 'boolean' ? { visible: v.visible } : {}), ...(typeof v.accent === 'string' || v.accent === null ? { accent: v.accent } : {}),
    ...(Number.isFinite(v.scale) ? { scale: num(v.scale, 1, 0.5, 2) } : {}), ...(typeof v.title === 'string' ? { title: v.title.slice(0, 200) } : {}), ...(typeof v.text === 'string' || v.text === null ? { text: v.text } : {}), ...(typeof v.src === 'string' && v.src.startsWith('data:image/') ? { src: v.src } : {}),
    ...(PLAN_SCALES.includes(v.ms) ? { ms: v.ms } : {}), ...(v.view && typeof v.view === 'object' && [v.view.z, v.view.cx, v.view.cy].every(Number.isFinite) ? { view: clampView({ z: +v.view.z, cx: +v.view.cx, cy: +v.view.cy }) } : {}) };
  a.view = x.view === 'all' ? 'all' : 'one'; a.slots = !!x.slots; a.started = !!x.started; a.tv = Math.round(num(x.tv, 0, 0, 1e4));
  if (x.sec && typeof x.sec === 'object') for (const [k, v] of Object.entries(x.sec)) if (typeof v === 'boolean') a.sec[k] = v;
  if (x.txt && typeof x.txt === 'object') for (const k of ['proj', 'stamp', 'shifr', 'tik', 'src'] as const) if (typeof x.txt[k] === 'string') a.txt[k] = x.txt[k].slice(0, 300);
  if (x.ttl && typeof x.ttl === 'object') for (const [k, v] of Object.entries(x.ttl)) if (/^\d+$/.test(k) && typeof v === 'string') a.ttl[+k] = v.slice(0, 200);
  if (x.chap && typeof x.chap === 'object') for (const [k, v] of Object.entries(x.chap as Record<string, any>)) if (/^\d+$/.test(k) && v && typeof v === 'object') a.chap[+k] = Object.fromEntries((['n', 't', 'note'] as const).filter(q => typeof v[q] === 'string').map(q => [q, String(v[q]).slice(0, 600)]));
  if (x.hide && typeof x.hide === 'object') for (const k of ['stamp', 'shifr', 'head', 'foot'] as const) if (x.hide[k] === true) a.hide[k] = true;
  return a;
}

/** Saqlangan (yoki tashqaridan ochilgan) obyektni toʻliq ChDoc ga keltirish. v1 (eski albom) varaqlari erkin varaq boʻlib qoladi. */
export function normDoc(o: unknown, title = ''): ChDoc {
  const d = blankDoc(title);
  if (!o || typeof o !== 'object') return d;
  const x = o as Record<string, any>;
  const pages: ChPage[] = (Array.isArray(x.pages) ? x.pages : []).slice(0, 200).map((p: any): ChPage | null => {
    if (!p || typeof p !== 'object') return null;
    const layers: ChLayer[] = (Array.isArray(p.layers) ? p.layers : []).filter((l: any) => l && typeof l.id === 'string').slice(0, 50)
      .map((l: any) => ({ id: safeId(l.id) ? l.id : cid('l'), name: str(l.name, 'Qatlam', 80), visible: l.visible !== false, locked: !!l.locked }));
    if (!layers.length) layers.push(...defaultLayers());
    const els = normEls(p.els, layers);
    const paper = (['A4', 'A3', 'A2', 'A1', 'A0', 'A0+', 'custom'] as ChPaper[]).includes(p.paper) ? p.paper : 'A3';
    return { id: safeId(p.id) ? p.id : cid('p'), name: str(p.name, 'Varaq', 120), paper, landscape: p.landscape !== false, ...(paper === 'custom' ? { w: num(p.w, 420, 50, 5000), h: num(p.h, 297, 50, 5000) } : {}), layers, els, ...(typeof p.tpl === 'string' ? { tpl: p.tpl } : {}) };
  }).filter(Boolean) as ChPage[];
  d.pages = pages;
  d.auto = normAuto(x.auto);
  d.handLayers = normLayers(x.handLayers);
  d.hand = normEls(x.hand, d.handLayers);
  // eski (v1) albom: varaqlari erkin varaq, kirish oynasi koʻrsatilmaydi (avval ishlagan albom ochiladi)
  if (x.v !== 2 && pages.length) { d.auto.started = true; d.v = 1; d.cur = Math.round(num(x.cur, 0, 0, pages.length - 1)); }
  else d.cur = Math.round(num(x.cur, 0, 0, 1e4));
  d.title = str(x.title, title, 200);
  d.palette = str(x.palette, 'asosiy', 40);
  if (x.album && typeof x.album === 'object') d.album = { stamp: x.album.stamp !== false, numbering: x.album.numbering !== false, toc: !!x.album.toc, author: str(x.album.author, '', 120) };
  if (Array.isArray(x.inbox)) d.inbox = x.inbox.filter((i: any) => i && typeof i.id === 'string').slice(-30).map((i: any) => ({ id: safeId(i.id) ? i.id : cid('i'), name: str(i.name, '', 120), kind: i.kind === 'scene' || i.kind === 'plan' ? i.kind : 'sheet', ...(typeof i.svg === 'string' ? { svg: safeSvg(i.svg) } : {}), ...(Array.isArray(i.vb) ? { vb: i.vb.map(Number) } : {}), ...(safeSrc(i.src) ? { src: safeSrc(i.src) } : {}), w: num(i.w, 200, 1, 5000), h: num(i.h, 150, 1, 5000), ...(typeof i.scale === 'number' ? { scale: i.scale } : {}), ...(Number.isFinite(i.north) ? { north: Number(i.north) } : {}), ...(i.page === true ? { page: true } : {}), at: str(i.at, new Date().toISOString(), 40) }));
  if (x.kor && typeof x.kor === 'object') d.kor = {
    v: (Array.isArray(x.kor.v) ? x.kor.v : []).filter((k: unknown) => typeof k === 'string').slice(0, 500).map((k: string) => k.slice(0, 120)),
    q: (Array.isArray(x.kor.q) ? x.kor.q : []).filter((q: any) => q && typeof q.k === 'string' && Number.isInteger(q.c) && /^#[0-9a-f]{6}$/i.test(q.r) && Array.isArray(q.s)).slice(0, 300)
      .map((q: any) => ({ k: q.k.slice(0, 120), c: q.c, r: q.r, s: q.s.slice(0, 60).map((l: unknown) => (Array.isArray(l) ? l.map(pt).filter(Boolean).slice(0, 600) as [number, number][] : [])) })) };
  if (x.ui && typeof x.ui === 'object') d.ui = { ...d.ui, ...x.ui };
  return d;
}

/** Element chegarasi (mm): [x0, y0, x1, y1] — burilishsiz */
export function bbox(e: ChEl): [number, number, number, number] {
  if (e.pts?.length && e.x == null) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const [x, y] of e.pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
    const pad = e.t === 'flow' || e.t === 'zone' ? (e.style.width ?? 4) / 2 + (e.style.halo ?? 0) : e.t === 'row' ? (e.row?.size ?? 4) / 2 : (e.style.width ?? 0.5) / 2;
    return [a - pad, b - pad, c + pad, d + pad];
  }
  const x = e.x ?? 0, y = e.y ?? 0, w = e.w ?? 10, h = e.h ?? 10;
  return [Math.min(x, x + w), Math.min(y, y + h), Math.max(x, x + w), Math.max(y, y + h)];
}
export const center = (e: ChEl): [number, number] => { const b = bbox(e); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };

/** Elementni siljitish (nusxa qaytaradi) */
export function moved(e: ChEl, dx: number, dy: number): ChEl {
  const n: ChEl = { ...e, style: { ...e.style } };
  if (e.pts) n.pts = e.pts.map(([x, y]) => [x + dx, y + dy]);
  if (e.x != null) n.x = e.x + dx; if (e.y != null) n.y = e.y + dy;
  return n;
}
/** Chegarani yangi qutiga moslash (oʻlcham oʻzgartirish) */
export function fitTo(e: ChEl, from: [number, number, number, number], to: [number, number, number, number]): ChEl {
  const sx = (to[2] - to[0]) / ((from[2] - from[0]) || 1), sy = (to[3] - to[1]) / ((from[3] - from[1]) || 1);
  const f = (x: number, y: number): [number, number] => [to[0] + (x - from[0]) * sx, to[1] + (y - from[1]) * sy];
  const n: ChEl = { ...e, style: { ...e.style } };
  if (e.pts) n.pts = e.pts.map(([x, y]) => f(x, y));
  if (e.x != null && e.w != null) { const [x, y] = f(e.x, e.y ?? 0); n.x = x; n.y = y; n.w = e.w * sx; n.h = (e.h ?? 0) * sy; }
  if (e.t === 'text' && e.style.size) n.style.size = Math.max(4, e.style.size * Math.sqrt(Math.abs(sx * sy)));
  if (e.t === 'icon' && e.w) { /* belgi — kvadrat */ const s = Math.max(n.w!, n.h!); n.w = s; n.h = s; }
  return n;
}
/** 05.12 (qayta sinov N10): standart masshtablar — katakka sigʻdirilgan xarita «1:6 857» emas, eng yaqin kichikroq standartga (1:10 000)
 *  tushiriladi: oyna oʻlchami oʻzgarmaydi, atrofdan biroz koʻproq koʻrinadi.
 *  22.12 (albom tahlili): 1:7 500 qoʻshildi — 69 ga hudud A3 albom varagʻida 1:10 000 da ramkaning ~35 % ini egallardi */
export const STD_SCALES = [50, 75, 100, 200, 250, 400, 500, 800, 1000, 2000, 2500, 5000, 7500, 10000, 20000, 25000, 50000, 100000, 200000, 250000, 500000, 1000000, 2000000, 2500000, 5000000];
/** k — mm / koʻrinish birligi; scale0 — asl 1:N (k = 1 da). Natija masshtabi standart boʻladigan k (≤ k) */
export function snapK(scale0: number | undefined, k: number): number {
  if (!scale0 || !(k > 0)) return k;
  const N = scale0 / k, S = STD_SCALES.find(s => s >= N * 0.999);
  return S ? scale0 / S : k;
}
/** Xarita oynasi joriy masshtabi: asl 1:N × (asl kenglik / joriy kenglik) */
/** Xarita oynasidagi shimol burchagi: maʼlum boʻlsa — oʻzi; masshtabli vektor xarita (Master rejadan) — tepaga */
export const mapNorth = (e: ChEl): number | null => (e.t !== 'map' ? null : Number.isFinite(e.north) ? e.north! : e.svg && e.scale ? 0 : null);
export const mapScale = (e: ChEl): number | null => (e.t === 'map' && e.scale && e.natW && e.w ? Math.round(e.scale * e.natW / Math.abs(e.w)) : null);
