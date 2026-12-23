/**
 * «Bosh reja taxtasi» oynasi — PROTOTIP (11.12.2026, egasi: «taxtani atrof bilan sinab, Render sahifasiga ula»).
 * Render sahifasining chap panelidagi tugmadan ochiladi (dinamik import — asosiy boʻlak ogʻirlashmaydi).
 *  - loyiha: shu sahifa ochilgan Master reja loyihasi (brauzer bazasidan), atrof — Master reja yuklab keshga yozgan nusxa (tarmoqqa chiqilmaydi);
 *  - taxta kod bilan chiziladi (render/taxta.ts) — tanga sarflanmaydi;
 *  - «Asos rasm qilish»: yozuvsiz qatlam Render manbalariga qoʻshiladi (AI bilan boyitish uchun), sozlama manba bilan saqlanadi;
 *  - natija oynasida «Yozuv qatlamini qoʻshish»: AI natijasi ustiga loyihadagi haqiqiy yozuv va raqamlar tushadi (textOver).
 */
import type { Project } from '../core/doc';
import { frame } from '../core/geo';
import { areaFrame } from '../core/boundary';
import { getProject, cacheGet } from '../storage/db';
import { ctxProject, scoped } from '../core/projctx';
import { cacheKey, refresh, type ContextBundle } from '../context/load';
import type { SheetCtx } from '../core/sheet';
import { taxtaSvg, type TaxtaOpts, type TaxtaPalette } from './taxta';
import { tr } from '../i18n';
import { h, toast } from '../ui/dom';
import { kutYoz } from '../ui/kolba';

/** Saqlanadigan sozlama (manba bilan birga) — TaxtaOpts ga toOpts() aylantiradi */
export interface TaxtaSet { title: string; sub: string; palette: TaxtaPalette; sun: 'yoz' | 'kuz' | 'badiiy'; around: number; limits: boolean; floors: boolean; /** 16.12: bino ustida — qavatlar soni, tartib raqami (va binolar roʻyxati) yoki hech narsa */ marks?: 'qavat' | 'raqam' | 'yoq' }
const PALS: [TaxtaPalette, string][] = [['albom', 'Albom'], ['sokin', 'Sokin'], ['qum', 'Qum'], ['kulrang', 'Kulrang']];
const SUNS: [TaxtaSet['sun'], string, string][] = [['yoz', 'Yoz, 15:30', '21-iyun, 15:30'], ['kuz', 'Kuz, 17:00', '22-sentabr, 17:00'], ['badiiy', 'Badiiy', 'Shimoli-gʻarbdan, bir xil uzunlikda']];
const AROUND = [0, 100, 200, 300];
const MARKS: [NonNullable<TaxtaSet['marks']>, string, string][] = [['qavat', 'Qavatlar', 'Bino ustida qavatlar soni'], ['raqam', 'Raqam', 'Bino ustida tartib raqami, yonda binolar roʻyxati: raqamlar, vazifa, qavatlar, maydon'], ['yoq', 'Yoʻq', 'Bino ustida yozuv yoʻq']];
/** PNG oʻlchami: taxta 1400 × 990 ning 2 barobari (A3 da ≈ 170 dpi) */
const PX = 2;
const K_SET = 'render-taxta';

const sunOf = (s: TaxtaSet['sun']): TaxtaOpts['sun'] => (s === 'badiiy' ? 'badiiy' : s === 'kuz' ? { month: 9, day: 22, hour: 17 } : { month: 6, day: 21, hour: 15.5 });
export const toOpts = (s: TaxtaSet): TaxtaOpts => ({ title: s.title, sub: s.sub || undefined, palette: s.palette, sun: sunOf(s.sun), around: s.around, limits: s.limits, floors: s.floors, marks: s.marks ?? (s.floors === false ? 'yoq' : 'qavat'), tr });

const defSet = (doc: Project): TaxtaSet => ({ title: doc.name, sub: '', palette: 'albom', sun: 'yoz', around: 0, limits: true, floors: true, marks: 'raqam' });
function loadSet(doc: Project): TaxtaSet {
  const d = defSet(doc);
  try { const v = JSON.parse(localStorage.getItem(scoped(K_SET)) || 'null') as Partial<TaxtaSet> | null; if (v && typeof v === 'object') return { ...d, ...v, palette: PALS.some(p => p[0] === v.palette) ? v.palette! : d.palette, sun: SUNS.some(x => x[0] === v.sun) ? v.sun! : d.sun, around: AROUND.includes(Number(v.around)) ? Number(v.around) : 0, marks: MARKS.some(m => m[0] === v.marks) ? v.marks : v.floors === false ? 'yoq' : d.marks }; } catch { /* buzilgan yozuv */ }
  return d;
}
const saveSet = (s: TaxtaSet) => { try { localStorage.setItem(scoped(K_SET), JSON.stringify(s)); } catch { /* xotira toʻla */ } };

/** Shu sahifa ochilgan Master reja loyihasi (yoʻq yoki boʻsh boʻlsa — null) */
export async function taxtaDoc(): Promise<Project | null> {
  const p = ctxProject(); if (!p) return null;
  try { const d = await getProject(p); return d && (d.site || d.buildings.length) ? d : null; } catch { return null; }
}
/** Atrof: Master reja yuklab keshga yozgan nusxadan (tarmoqsiz). Yuklanmagan boʻlsa — null */
export async function taxtaCtx(doc: Project): Promise<SheetCtx | null> {
  const cs = doc.context; if (!cs?.loaded) return null;
  try {
    const C = cs.area ? areaFrame(cs.area).center : doc.origin, raw = await cacheGet<ContextBundle>(cacheKey(C, cs.radius)); if (!raw) return null;
    const o = refresh(raw).osm, fr = frame(doc.origin), L = (r: [number, number][]) => r.map(fr.toLocal);
    return {
      buildings: o.buildings.map(x => ({ id: x.id, rings: x.rings.map(L), h: x.h })),
      roads: o.roads.map(x => ({ id: x.id, pts: L(x.pts), w: x.w, cls: x.cls, ...(x.name ? { name: x.name } : {}) })),
      rails: o.rails.map(x => L(x.pts)), water: o.water.map(x => x.rings.map(L)), waterways: o.waterways.map(x => ({ pts: L(x.pts), w: x.w })),
      green: o.green.map(x => ({ rings: x.rings.map(L), kind: x.kind })), trees: o.trees.map(fr.toLocal),
      genplan: null, kadastr: null, terrain: null, stops: [],
    };
  } catch { return null; }
}

/**
 * Rasmga aylantirilgan SVG sahifa shriftlarini koʻrmaydi — Archivo (lotin bloklari) SVG ichiga joylanadi.
 * Tarmoq boʻlmasa yoki 4 s ichida kelmasa — tizim shrifti (Helvetica / Arial) bilan chiqadi.
 */
let fontCss: Promise<string> | null = null;
function fontStyle(): Promise<string> {
  return fontCss ??= (async () => {
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 4000);
      const css = await (await fetch('https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;700&display=swap', { signal: ctl.signal })).text();
      const faces = css.split('/*').map(b => b.trim()).filter(b => /^latin(-ext)?\s*\*\//.test(b)).map(b => b.slice(b.indexOf('@font-face')));
      const urls = [...new Set(faces.flatMap(f => [...f.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1])))];
      const data = new Map<string, string>();
      await Promise.all(urls.map(async u => { const b = await (await fetch(u, { signal: ctl.signal })).blob(); data.set(u, await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b); })); }));
      clearTimeout(t);
      return faces.map(f => f.replace(/url\((https:[^)]+)\)/g, (_, u: string) => `url(${data.get(u) ?? u})`)).join('');
    } catch { fontCss = null; return ''; }
  })();
}
/** SVG → rasm (dataURL). under — ostiga qoʻyiladigan rasm (AI natijasi), taxta oʻlchamiga choʻziladi; jpeg — yozuvsiz asos uchun (yengil) */
export async function rasterize(svg: string, w: number, hh: number, under?: string, type: 'image/png' | 'image/jpeg' = 'image/png'): Promise<string> {
  const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('rasm ochilmadi')); im.src = src; });
  const fc = svg.includes('<text') ? await fontStyle() : '';
  const u = URL.createObjectURL(new Blob([fc ? svg.replace('<defs>', `<defs><style>${fc}</style>`) : svg], { type: 'image/svg+xml' }));
  try {
    const c = document.createElement('canvas'); c.width = w; c.height = hh;
    const g = c.getContext('2d')!;
    if (under) g.drawImage(await load(under), 0, 0, w, hh);
    g.drawImage(await load(u), 0, 0, w, hh);
    return type === 'image/jpeg' ? c.toDataURL(type, 0.92) : c.toDataURL(type);
  } finally { URL.revokeObjectURL(u); }
}
function download(name: string, href: string): void { const a = document.createElement('a'); a.href = href; a.download = name; document.body.append(a); a.click(); a.remove(); }
/** fayl nomi — faqat lotin harflari va raqamlar (oʻ, gʻ belgisi tushiriladi): ayrim brauzerlar boshqa belgili nomni «download» ga almashtiradi */
const fileName = (doc: Project, ext: string) => `bosh-reja-taxtasi-${doc.name.replace(/[ʻʼ‘’'`]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'loyiha'}.${ext}`;

/** AI natijasi (yozuvsiz taxta boyitilgani) ustiga haqiqiy yozuv qatlami → PNG (dataURL) */
export async function textOver(ai: string, set: TaxtaSet): Promise<{ url: string; name: string } | null> {
  const doc = await taxtaDoc(); if (!doc) return null;
  const r = taxtaSvg(doc, await taxtaCtx(doc), { ...toOpts(set), layer: 'text' });
  return { url: await rasterize(r.svg, r.width * PX, r.height * PX, ai), name: fileName(doc, 'png') };
}

export interface TaxtaHost { /** yozuvsiz qatlam Render manbalariga: rasm, oʻlcham, nom va sozlama */ onBase(img: string, w: number, h: number, name: string, set: TaxtaSet): Promise<void> }

/** Oynani ochish. Loyiha boʻlmasa — xabar, oyna ochilmaydi. */
export async function openTaxta(root: HTMLElement, host: TaxtaHost): Promise<void> {
  const d0 = await taxtaDoc();
  if (!d0) { toast(tr('Bosh reja taxtasi uchun Master reja loyihasi kerak: avval loyihani oching yoki yarating')); return; }
  const doc: Project = d0, ctx = await taxtaCtx(doc), S = loadSet(doc);
  if (!ctx) S.around = 0;
  const over = h('div', { class: 'ren-over ren-tx', id: 'renTaxta', role: 'dialog', 'aria-label': tr('Bosh reja taxtasi') });
  const stage = h('div', { class: 'ren-vstage ren-txs' }), side = h('aside', { class: 'panel ren-va ren-txa' });
  let busy = false, ms = 0;
  const close = () => { over.remove(); document.removeEventListener('keydown', onKey, true); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);

  const draw = () => {
    const t0 = performance.now(), r = taxtaSvg(doc, ctx, toOpts(S));
    ms = Math.round(performance.now() - t0);
    stage.innerHTML = r.svg;
    const sv = stage.querySelector('svg'); if (sv) { sv.removeAttribute('width'); sv.removeAttribute('height'); sv.setAttribute('class', 'ren-txsvg'); sv.setAttribute('role', 'img'); sv.setAttribute('aria-label', tr('Bosh reja taxtasi')); }
    const tm = side.querySelector('#txMs'); if (tm) tm.textContent = `${ms} ms`;
  };
  const set = (p: Partial<TaxtaSet>) => { Object.assign(S, p); saveSet(S); draw(); renderSide(); };
  const seg = <T extends string | number>(id: string, label: string, items: [T, string, string?][], cur: T, on: (v: T) => void, dis = false) => h('div', { class: 'ren-txf' },
    h('div', { class: 'glabel' }, h('span', {}, tr(label))),
    h('div', { class: 'seg sm', role: 'group', 'aria-label': tr(label), id }, ...items.map(([k, n, t]) => h('button', { type: 'button', 'aria-pressed': cur === k, 'data-v': String(k), disabled: dis && k !== 0, title: t ? tr(t) : null, onclick: () => on(k) }, tr(n)))));
  const chk = (id: string, label: string, v: boolean, on: (v: boolean) => void) => { const i = h('input', { type: 'checkbox', id }) as HTMLInputElement; i.checked = v; i.onchange = () => on(i.checked); return h('label', { class: 'ren-txc', for: id }, i, h('span', {}, tr(label))); };
  const text = (id: string, label: string, v: string, ph: string, on: (v: string) => void) => { const i = h('input', { class: 'input', type: 'text', id, maxlength: 90, placeholder: tr(ph) }) as HTMLInputElement; i.value = v; i.onchange = () => on(i.value.trim()); return h('div', { class: 'ren-txf' }, h('label', { class: 'glabel', for: id }, h('span', {}, tr(label))), i); };
  const act = async (fn: () => Promise<void>) => { if (busy) return; busy = true; renderSide(); try { await fn(); } catch (e) { toast(`${tr('Taxta tayyorlanmadi')}: ${(e as Error).message}`); } finally { busy = false; if (over.isConnected) renderSide(); } };

  function renderSide(): void {
    side.replaceChildren(
      h('h3', {}, tr('Taxta sozlamalari')),
      text('txTitle', 'Sarlavha', S.title, 'loyiha nomi', v => set({ title: v || doc.name })),
      text('txSub', 'Izoh', S.sub, 'masalan: 8 ga · 8 ta daha · 40 ta bino', v => set({ sub: v })),
      seg('txPal', 'Rang toʻplami', PALS, S.palette, v => set({ palette: v })),
      seg('txSun', 'Soya (taxta)', SUNS, S.sun, v => set({ sun: v })),
      seg('txAround', 'Atrof', AROUND.map(m => [m, m ? `${m} m` : tr('Zich')] as [number, string]), S.around, v => set({ around: v }), !ctx),
      ctx ? '' : h('p', { class: 't-small', id: 'txNoCtx' }, tr('Atrof yuklanmagan. Master rejada 1-qadamda atrofni yuklang — qoʻshni binolar, yoʻllar va suv taxtada chiqadi.')),
      chk('txLim', 'Cheklovlar: qurib boʻlmaydigan joy, kanal, ELU', S.limits, v => set({ limits: v })),
      seg('txMarks', 'Bino ustida', MARKS, S.marks ?? 'qavat', v => set({ marks: v, floors: v !== 'yoq' })),
      h('p', { class: 't-small' }, tr('Taxta kod bilan chiziladi: geometriya, raqam va yozuv loyihadan. Tanga sarflanmaydi.'), ' ', h('code', { id: 'txMs' }, `${ms} ms`)),
      h('span', { class: 'sp' }),
      h('button', { type: 'button', class: 'btn btn-block btn-primary', id: 'txBase', disabled: busy, title: tr('Yozuvsiz qatlam asos rasm boʻladi. Render qilingach, natija oynasida haqiqiy yozuv ustiga qoʻyiladi.'), onclick: () => void act(async () => {
        const r = taxtaSvg(doc, ctx, { ...toOpts(S), layer: 'plan' }), img = await rasterize(r.svg, r.width * PX, r.height * PX, undefined, 'image/jpeg');
        await host.onBase(img, r.width * PX, r.height * PX, `${tr('Bosh reja taxtasi')} · ${S.title}`, { ...S }); close();
      }) }, busy ? '…' : tr('AI bilan boyitish uchun asos qilish')),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn btn-sm', id: 'txPng', disabled: busy, onclick: () => void act(async () => { const r = taxtaSvg(doc, ctx, toOpts(S)); download(fileName(doc, 'png'), await rasterize(r.svg, r.width * PX, r.height * PX)); }) }, tr('PNG yuklab olish')),
        h('button', { type: 'button', class: 'btn btn-sm', id: 'txSvg', disabled: busy, onclick: () => { const r = taxtaSvg(doc, ctx, toOpts(S)), u = URL.createObjectURL(new Blob([r.svg], { type: 'image/svg+xml' })); download(fileName(doc, 'svg'), u); setTimeout(() => URL.revokeObjectURL(u), 4000); } }, tr('SVG yuklab olish'))),
    );
  }

  over.append(
    h('header', { class: 'eko glass ren-vh' },
      h('button', { type: 'button', class: 'btn btn-ghost', id: 'txBack', onclick: close }, '‹ ', tr('Render studiyasi')),
      h('span', { class: 'vr' }),
      h('div', { class: 'nm' }, h('b', {}, tr('Bosh reja taxtasi')), h('code', {}, `${doc.name} · ${tr('bepul')}`)),
      h('span', { class: 'sp' })),
    h('div', { class: 'ren-vb' }, stage, side));
  root.append(over);
  renderSide();
  // birinchi chizish ogʻir boʻlishi mumkin (koʻrsatkichlar hisobi) — avval oyna, keyin taxta
  stage.append(h('p', { class: 't-small', id: 'txWait' }, kutYoz(tr('Taxta chizilmoqda: koʻrsatkichlar loyihadan hisoblanmoqda…'))));
  await new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 30)));
  if (over.isConnected) draw();
}
