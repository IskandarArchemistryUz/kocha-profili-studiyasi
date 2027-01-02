/**
 * Render studiyasi manbalari va natijalari — umumiy IndexedDB keshida («archemistry-mr» → cache).
 * Boshqa xizmatlar `sendToRender()` bilan rasm yoki model yuboradi va render.html ochiladi.
 */
import { openSvc } from '../ui/desktop';
import { cacheGet, cachePut } from '../storage/db';
import { scoped } from '../core/projctx';
import type { Subject } from './providers';
import type { ZoneMaps } from './zonacheck';

export type From = 'mr' | 'joy' | 'ks' | 'chz' | 'bg' | 'fayl' | 'natija';
/** Kirish rasmi (asos yoki referens) — dataURL */
/** facts — sahna faktlari (butun son): server promptiga yoziladi (masalan kesim: floorsLeft / floorsRight) */
export interface RenderSrc { id: string; name: string; from: From; subj: Subject; t: string; img: string; w?: number; h?: number; facts?: Record<string, number>; /** Bogʻshunos aksonometriyasi: chuqurlik va ID-maska (dataURL), qisqa tavsif (modelga) */ depth?: string; mask?: string; hint?: string;
  /** 11.12 prototip («Rejaga qaytarish»): tepadan kadr burchaklarining lon/lat chegarasi [gʻarb, janub, sharq, shimol] — Master reja yuborsa, landshaft DXF UTM 42N da chiqadi */
  geo?: { bbox: [number, number, number, number] };
  /** Koʻchasoz: zona tekshiruvi xaritalari (asos kadri bilan bir xil) va pasport — natija «zona aniqligi» bilan oʻqiladi (zonacheck.ts) */
  zmap?: ZoneMaps;
  /** 16.12 «Rakurslar toʻplami»: kadrning oʻz uslubi (oqshom/tun → «kech») — foydalanuvchi «Foto» ni tanlaganda shu ishlatiladi */
  sty?: string;
  /** 16.12 prototip: manba «Bosh reja taxtasi» ning yozuvsiz qatlami — natija ustiga yozuv qatlami shu sozlama bilan qoʻyiladi */
  taxta?: import('./taxta-ui').TaxtaSet }
/**
 * Natija: 13.11 dan — server tarixidagi ish (job). Keshda faqat 512 px eskiz (src) va asosning kichik nusxasi (orig);
 * toʻliq rasm har ochilganda serverdan (qisqa muddatli havola). Eski yozuvlarda (job yoʻq) src — toʻliq rasm.
 */
export interface RenderOut { id: string; srcId: string; src: string; orig: string; name: string; prompt: string; model: string; t: string; sty: string; fid: string; refs: number; job?: string; status?: string;
  /** Faqat shu kadrni yaratishda ishlatilgan Master reja rakursi. */
  hint?: string;
  /** 11.12 prototip: video natija havolasi va ota natija (taxtada ulanadi) */
  vid?: string; par?: string;
  /** 16.12 prototip «Belgilab tahrirlash»: natija brauzerda asl rasm ustiga qoʻyilgan (src — toʻliq rasm); edit — serverdagi xom ish (tarixdan qayta tortilmaydi) */
  edit?: string }
export const K_SRC = 'render-src', K_OUT = 'render-out', MAX_SRC = 30, MAX_OUT = 60;
const uid = (p: string) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/**
 * 22.11 (egasi: «loyihalar aralashib ketyapti»): manba va natijalar loyihaga ajratilgan (`render-src@<id>`).
 * Boshqa xizmatdan yuborilgan rasm avval umumiy «render-inbox» ga tushadi; Render qaysi loyihada ochilsa, oʻsha loyihaga olinadi.
 */
export const K_INBOX = 'render-inbox';
const kS = () => scoped(K_SRC), kO = () => scoped(K_OUT);
export async function listSrc(): Promise<RenderSrc[]> { return (await cacheGet<RenderSrc[]>(kS())) ?? []; }
export async function listOut(): Promise<RenderOut[]> { return (await cacheGet<RenderOut[]>(kO())) ?? []; }
/** One local write for the whole route. The original 3D file stays on the device. */
export async function addModelViews(shots:{name:string;img:string}[]):Promise<RenderSrc[]> {
  const key=kS(), t=new Date().toISOString();
  const added:RenderSrc[]=shots.map(s=>({...s,id:uid('m3'),t,from:'fayl',subj:'bino',w:2048,h:1152}));
  const old=await cacheGet<RenderSrc[]>(key)??[];
  await cachePut(key,[...added,...old].slice(0,MAX_SRC));
  return added;
}
export async function addSrc(s: Omit<RenderSrc, 'id' | 't'>): Promise<RenderSrc> {
  const it: RenderSrc = { ...s, id: uid('s'), t: new Date().toISOString() };
  const all = await listSrc(); await cachePut(kS(), [it, ...all].slice(0, MAX_SRC)); return it;
}
/** Kiruvchi qutidan shu loyihaga olish (#/s/<id>): topilsa — loyiha manbalariga qoʻshiladi va qutidan oʻchiriladi */
export async function takeInbox(id: string): Promise<boolean> {
  const box = (await cacheGet<RenderSrc[]>(K_INBOX)) ?? [], it = box.find(x => x.id === id); if (!it) return false;
  const all = (await listSrc()).filter(x => x.id !== id);
  await cachePut(kS(), [it, ...all].slice(0, MAX_SRC)); await cachePut(K_INBOX, box.filter(x => x.id !== id)); return true;
}
export async function delSrc(id: string): Promise<void> { await cachePut(kS(), (await listSrc()).filter(s => s.id !== id)); }
// 11.12: bir vaqtda tugagan bir nechta natija (variantlar, «Kun vaqti va fasl» 4 uslubi) bir-birini oʻchirib yubormasin —
// oʻqish→yozish navbat bilan (oldin parallel addOut lardan faqat 1–2 tasi qolardi)
let outQ: Promise<unknown> = Promise.resolve();
function serial<T>(f: () => Promise<T>): Promise<T> { const p = outQ.then(f, f); outQ = p.catch(() => undefined); return p; }
export function addOut(o: Omit<RenderOut, 'id' | 't'> & { t?: string }): Promise<RenderOut> {
  return serial(async () => {
    const it: RenderOut = { ...o, id: o.job ? `j${o.job}` : uid('r'), t: o.t ?? new Date().toISOString() };
    const all = (await listOut()).filter(x => x.id !== it.id);
    await cachePut(kO(), [it, ...all].sort((a, b) => b.t.localeCompare(a.t)).slice(0, MAX_OUT)); return it;
  });
}
export function delOut(id: string): Promise<void> { return serial(async () => { await cachePut(kO(), (await listOut()).filter(s => s.id !== id)); }); }

const blobUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b); });

/** Boshqa xizmatdan: kadrni qoʻshish va Render studiyasini ochish (render.html shu rasmni asos qilib ochadi) */
export async function sendToRender(s: Omit<RenderSrc, 'id' | 't'>, href = './render.html'): Promise<void> {
  // E1 (11.11, egasi: b variant): toza rasm Render studiyasiga — PNG narxida (2 tanga); oldin darvozasiz ketardi va u yerdan saqlab olinardi
  if (s.from !== 'fayl' && s.from !== 'natija') {
    const { exportGate, needWm, freeRaster } = await import('../core/wm');
    const mode = await exportGate({ name: `render-${s.from}.png`, item: 'mr.png', sample: s.img, paid: true });
    if (!mode) return;
    if (mode === 'wm' && needWm()) { const b = await freeRaster(s.img); s = { ...s, w: undefined, h: undefined, img: await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b); }) }; }   // hisob oʻchiq (mahalliy sinov) — belgili
  }
  // Master reja kadri kiruvchi qutiga ham aynan serverga yuboriladigan sifatda tushadi.
  if (s.from === 'mr' && typeof document !== 'undefined') {
    try { const { toUpload } = await import('./api'); const r = await toUpload(s.img, 2048, undefined, 'mr'); s = { ...s, w: r.w, h: r.h, img: await blobUrl(r.blob) }; } catch { /* kichraytirilmasa — asl kadr */ }
  }
  if (!s.w && typeof Image !== 'undefined') { const im = new Image(); im.src = s.img; try { await im.decode(); s = { ...s, w: im.naturalWidth, h: im.naturalHeight }; } catch { /* oʻlchamsiz */ } }
  const it: RenderSrc = { ...s, id: uid('s'), t: new Date().toISOString() };
  const box = (await cacheGet<RenderSrc[]>(K_INBOX)) ?? []; await cachePut(K_INBOX, [it, ...box].slice(0, 10));
  openSvc('ren', `${href}#/s/${it.id}`);   // 19.12: desktopda — Render oʻz oynasida
}

/**
 * 16.12 (egasi, «Avtomat rakurslar»): bir nechta kadr bitta toʻplam sifatida — darvoza bir marta (toʻplam nomi bilan), har kadr
 * 2048 px gacha olinadi, hammasi kiruvchi qutiga tushadi, Render `#/t/<id1,id2,…>` bilan ochiladi («Rakurslar toʻplami» andozasi).
 */
export async function sendSetToRender(list: Omit<RenderSrc, 'id' | 't'>[], href = './render.html'): Promise<void> {
  if (!list.length) return;
  let L = list;
  if (L[0].from !== 'fayl' && L[0].from !== 'natija') {
    const { exportGate, needWm, freeRaster } = await import('../core/wm');
    const mode = await exportGate({ name: `render-${L[0].from}-toplam.png`, item: 'mr.png', sample: L[0].img, paid: true });
    if (!mode) return;
    if (mode === 'wm' && needWm()) L = await Promise.all(L.map(async s => ({ ...s, w: undefined, h: undefined, img: await blobUrl(await freeRaster(s.img)) })));
  }
  const { toUpload } = await import('./api');
  const items: RenderSrc[] = [];
  for (const s0 of L) {
    let s = s0;
    try { const r = await toUpload(s.img, 2048, undefined, s.from === 'mr' ? 'mr' : 'photo'); s = { ...s, w: r.w, h: r.h, img: await blobUrl(r.blob) }; } catch { /* kichraytirilmasa — asl kadr */ }
    items.push({ ...s, id: uid('s'), t: new Date().toISOString() });
  }
  const box = (await cacheGet<RenderSrc[]>(K_INBOX)) ?? []; await cachePut(K_INBOX, [...items, ...box].slice(0, Math.max(10, items.length)));   // 16.12 (saytda sinov): 12 kadrli toʻplamda oxirgi 2 kadr (kesim, akso) kesilib qolardi
  openSvc('ren', `${href}#/t/${items.map(x => x.id).join(',')}`);
}
