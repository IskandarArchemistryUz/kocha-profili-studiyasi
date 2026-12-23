/**
 * Joyshunos telefon va planshetda: haqiqiy maʼlumot. Manbalar kompyuterdagi Joyshunos bilan bitta (OSM, relyef, Landsat, aholi, shamol stansiyasi, uybor.uz) —
 * faqat hammasi bitta mahalliy metr tizimida (hisob.ts). Har qatlam alohida keladi va alohida yiqiladi: biri ochilmasa, qolganlari ishlayveradi.
 */
import type { LngLat } from '../../core/doc';
import { frame, type Frame, type XY } from '../../core/geo';
import { ctxProject, scoped, seedSite } from '../../core/projctx';
import { windAt, type GlobalSrc } from '../../core/windsrc';
import type { Climate, Station } from '../../core/wind';
import { ContextManager } from '../../context/manager';
import { bboxAround } from '../../context/osm';
import { loadTerrain } from '../../context/tiles';
import { getLang, tr } from '../../i18n';
import { flow, noiseGrid, type Road } from '../models';
import { loadKadastr } from '../kadastr';
import { cellHa, kadWindow, popStats, readPop, type PopWin } from '../population';
import { loadLst, loadLstLandsat, LST_CMAP, lstTile, parseCmap, type LstGrid, type Px } from '../heat';
import { breaks, hexRing, loadNarx, narxAt, type NarxData } from '../narx';
import { projBuildings, inRing } from '../project';
import { ichida, markaz, odamlar, quyosh, relyefSon, silla, tarmoqQur, ulan, yuz, type AholiTor, type Bino, type Quyosh, type Tarmoq, type Tekis, type Tor, type Xizmat } from './hisob';

/** yoʻl va xizmatlar shu radiusda, binolar RB ichida (telefon internetiga ogʻir tushmasin), issiqlik RT ichida */
export const RY = 2000, RB = 1200, RT = 6000;
const TASH = [69.12, 41.16, 69.48, 41.42], tash = (c: LngLat): boolean => c[0] > TASH[0] && c[0] < TASH[2] && c[1] > TASH[1] && c[1] < TASH[3];

/* ---------- kompyuter bilan umumiy holat ---------- */
/** bitta sanoq: koʻcha oʻrtasidagi nuqta, nomi, daqiqa va oʻtganlar */
export interface Sanoq { x: number; y: number; nom: string; daq: number; n: Record<string, [number, number]>; t: number }
export interface JoyHolat { c: LngLat; r: number; site?: LngLat[] | null; sanoq?: Sanoq[]; yangi?: Tekis[]; [k: string]: unknown }
const KEY = (): string => scoped('joy-state');
const oqi = (): JoyHolat | null => { try { const o = JSON.parse(localStorage.getItem(KEY()) ?? 'null') as JoyHolat | null; return o && Array.isArray(o.c) && o.c.every(Number.isFinite) ? o : null; } catch { return null; } };
/** kompyuterda qoʻyilgan qatlam, palitra va boshqa maydonlar joyida qoladi */
export function holatYoz(q: Partial<JoyHolat>): void { try { localStorage.setItem(KEY(), JSON.stringify({ r: 500, on: ['relyef', 'shamol', 'xizmat', 'raqobat'], cat: 'cafe', base: 'stil', ...(oqi() ?? {}), ...q })); } catch { /* xotira toʻla */ } }
function kpsSite(): LngLat[] | null { try { const o = JSON.parse(localStorage.getItem(scoped('kps_site')) ?? 'null') as { ring?: number[][] } | null; if (o && Array.isArray(o.ring) && o.ring.length > 2) return o.ring.map(p => [+p[1], +p[0]]); } catch { /* */ } return null; }

/* ---------- tayyor maʼlumot ---------- */
export type Hol = 'kut' | 'bor' | 'yoq' | 'xato';
export interface Maydon { k: string; h: Tekis[] }
export interface Kocha { c: string; p: Tekis; nom?: string; /** poi.ts roadFlags */ f?: string }
export interface Narxlar { d: NarxData; k: string; cheg: number[]; katak: { x: number; y: number; n: number; m: number; r: Tekis }[]; qator: number[]; shahar: number | null; bu: { n: number; m: number; a: number; b: number } | null }
export interface Shamol { s: Station; k: number; p: number[]; km: number; src: 'epw' | GlobalSrc }
export interface Aholi extends AholiTor { ha: number; cite: string; nuq: [number, number, number][] }
export interface Joy {
  c: LngLat; fr: Frame; nom: string; manzil: string; loyiha: string | null; Q: Quyosh;
  /** uchastka chegarasi (chizilmagan boʻlsa null) va yarim oʻlchamlari */ site: Tekis | null; mk: XY; yarim: XY;
  B: Bino[]; lo: Bino[]; yer: Maydon[]; suv: { p: Tekis; kichik: boolean }[]; havza: Tekis[][]; temir: Tekis[]; R: Kocha[]; A: Xizmat[]; qosh: Bino[];
  T: Tarmoq | null; oqim: Float32Array | null; dem: Tor | null; demS: Tor | null; U: ReturnType<typeof relyefSon> | null; shv: Tor | null;
  lst: { yillar: number[]; T: Map<number, Tor>; ort: Map<number, number>; uch: Map<number, number>; landsat: boolean } | null;
  ah: Aholi | null; sham: Shamol | null; narx: Narxlar | null;
  hol: { bino: Hol; yol: Hol; dem: Hol; lst: Hol; ah: Hol; sham: Hol; narx: Hol; xiz: Hol };
}
export type Nima = 'bino' | 'yol' | 'dem' | 'lst' | 'ah' | 'sham' | 'narx' | 'oqim' | 'joy';
export interface Manba {
  J: Joy; /** joy oʻzgardi: hammasi qaytadan */ kochir(c: LngLat, nom?: string): void; /** yangi yoʻllar (piyoda tarmogʻiga qoʻshiladi) */ yangi(L: Tekis[]): void; /** issiqlikning qolgan yillari */ yillar(): void; narxOl(): void; oqimOl(): void; sanoq(): Sanoq[]; sanoqYoz(s: Sanoq[]): void; dispose(): void;
}

const tekis = (r: LngLat[], fr: Frame): Tekis => { const o: Tekis = [], n = r.length, y = n > 3 && r[0][0] === r[n - 1][0] && r[0][1] === r[n - 1][1] ? n - 1 : n; for (let i = 0; i < y; i++) { const p = fr.toLocal(r[i]); o.push(Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10); } return o; };
const chiziq = (r: LngLat[], fr: Frame): Tekis => r.flatMap(q => fr.toLocal(q));
/** soat yoʻnalishiga teskari halqa: hajm chizgichi devorning tashqi tomonini shundan biladi */
const teskari = (r: Tekis): Tekis => { if (yuz(r) >= 0) return r; const o: Tekis = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i], r[i + 1]); return o; };
const bino = (r: LngLat[], h: number, fr: Frame, L?: 1): Bino | null => { const t = teskari(tekis(r, fr)); if (t.length < 6) return null; const [x, y] = markaz(t); return { r: t, h, x, y, a: Math.abs(yuz(t)), o: 0, s: null, ...(L ? { L } : {}) }; };
const XN: Record<string, string> = { maktab: 'Maktab', mtm: 'Bogʻcha', poliklinika: 'Poliklinika', dorixona: 'Dorixona', savdo: 'Doʻkon', sport: 'Sport', mahalla: 'Mahalla markazi', bekat: 'Bekat', metro: 'Metro' };

let cmap: Promise<Map<number, number>> | null = null;
async function plitka(date: string, z: number, x: number, y: number): Promise<Px | null> {
  const r = await fetch(lstTile(date, z, x, y)); if (!r.ok) return null; const bm = await createImageBitmap(await r.blob()), cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height; const g = cv.getContext('2d', { willReadFrequently: true })!; g.drawImage(bm, 0, 0); return { w: bm.width, h: bm.height, data: g.getImageData(0, 0, bm.width, bm.height).data };
}
async function lstOl(c: LngLat, yil?: number): Promise<LstGrid | null> {
  const g = await loadLstLandsat(c, RT, 100, fetch.bind(globalThis), undefined, undefined, yil).catch(() => null); if (g || yil) return g;
  cmap ??= fetch(LST_CMAP).then(r => { if (!r.ok) throw new Error(`GIBS ${r.status}`); return r.text(); }).then(parseCmap).catch(e => { cmap = null; throw e; }); const m = await loadLst(c, RT, 250, await cmap, plitka); return m.used ? { ...m, src: 'modis' } : null;
}
/** boʻsh kataklar oʻrtacha bilan toʻldiriladi (izochiziq uzilmasin) */
function lstTor(g: LstGrid): { t: Tor; ort: number } { let s = 0, n = 0; for (const v of g.v) if (Number.isFinite(v)) { s += v; n++; } const ort = s / (n || 1), v = Float32Array.from(g.v, x => (Number.isFinite(x) ? x : ort)); return { t: { nx: g.n, ny: g.n, x0: -g.R, y0: -g.R, dx: g.step, dy: g.step, v }, ort }; }

async function manzilOl(c: LngLat): Promise<{ nom: string; manzil: string }> {
  const u = new URL('https://nominatim.openstreetmap.org/reverse'); u.search = new URLSearchParams({ lat: String(c[1]), lon: String(c[0]), format: 'jsonv2', zoom: '18', 'accept-language': getLang() === 'uz' ? 'uz,en,ru' : `${getLang()},en` }).toString();
  const r = await fetch(u.toString()); if (!r.ok) throw new Error(String(r.status)); const j = await r.json() as { name?: string; address?: Record<string, string>; display_name?: string }, a = j.address ?? {}, road = a.road || a.pedestrian || a.neighbourhood || a.suburb;
  return { nom: road ? `${road}${a.house_number ? `, ${a.house_number}` : ''}` : j.name || j.display_name?.split(',')[0] || '', manzil: [a.city || a.town || a.village || a.hamlet || '', a.county || a.city_district || ''].filter((x, i, A) => x && A.indexOf(x) === i).join(', ') };
}
const koord = (c: LngLat): string => `${c[1].toFixed(4)}, ${c[0].toFixed(4)}`;

function bosh(c: LngLat, nom: string, site: LngLat[] | null, loyiha: string | null): Joy {
  const fr = frame(c), s = site && site.length > 2 ? tekis(site, fr) : null; let mk: XY = [0, 0], yarim: XY = [120, 120];
  if (s) { const X = s.filter((_, i) => !(i & 1)), Y = s.filter((_, i) => i & 1), a = Math.min(...X), b = Math.max(...X), d = Math.min(...Y), e = Math.max(...Y); mk = [(a + b) / 2, (d + e) / 2]; yarim = [Math.max(20, (b - a) / 2), Math.max(20, (e - d) / 2)]; if (Math.hypot(...mk) > 900) { mk = [0, 0]; yarim = [120, 120]; } }
  return { c, fr, nom: nom || koord(c), manzil: '', loyiha, Q: quyosh(c), site: s, mk, yarim, B: [], lo: [], yer: [], suv: [], havza: [], temir: [], R: [], A: [], qosh: [], T: null, oqim: null, dem: null, demS: null, U: null, shv: null, lst: null, ah: null, sham: null, narx: null, hol: { bino: 'kut', yol: 'kut', dem: 'kut', lst: 'kut', ah: 'kut', sham: 'kut', narx: tash(c) ? 'kut' : 'yoq', xiz: 'kut' } };
}

/** ochilishdagi joy: saqlangan nuqta, boʻlmasa Master reja loyihasining uchastkasi */
export async function boshJoy(): Promise<{ c: LngLat; site: LngLat[] | null; loyiha: { nom: string; blds: { rings: LngLat[][]; h: number }[]; id: string; origin: LngLat } | null; yangi: boolean }> {
  const p = ctxProject(), S = oqi(); let loyiha: Awaited<ReturnType<typeof boshJoy>>['loyiha'] = null, site = S?.site ?? null, c: LngLat | null = S?.c ?? null;
  if (p) {
    const d = await (await import('../../storage/db')).getProject(p).catch(() => null);
    if (d) {
      const P = projBuildings(d as Parameters<typeof projBuildings>[0]); loyiha = { nom: d.name, blds: P.blds, id: p, origin: [d.origin[0], d.origin[1]] };
      if (!c) { seedSite(p, d.site?.rings[0]); site = kpsSite() ?? P.site; if (site) c = [site.reduce((a, q) => a + q[0], 0) / site.length, site.reduce((a, q) => a + q[1], 0) / site.length]; else if (Number.isFinite(d.origin?.[0])) c = [d.origin[0], d.origin[1]]; if (c) holatYoz({ c, site }); }
    }
  } else site ??= kpsSite();
  return { c: c ?? [69.2797, 41.3111], site, loyiha, yangi: !c };
}

export function manba(b: Awaited<ReturnType<typeof boshJoy>>, ozgardi: (n: Nima) => void): Manba {
  const ctx = new ContextManager(true); let seq = 0, tirik = true, siteLL = b.site, yollar: Road[] = [], yq: Tekis[] = [], jalb: { p: XY; w: number }[] = [], yilIsh = false, narxIsh = false;
  const nol = (c: LngLat, nom: string): Joy => { const J = bosh(c, nom, siteLL, b.loyiha?.nom ?? null); if (b.loyiha) J.lo = b.loyiha.blds.flatMap(x => bino(x.rings[0], x.h, J.fr, 1) ?? []).filter(x => Math.hypot(x.x, x.y) < RB); return J; };
  const M: Manba = { J: nol(b.c, b.loyiha?.nom ?? ''), kochir, yangi, yillar, narxOl, oqimOl, sanoq: () => oqi()?.sanoq ?? [], sanoqYoz: s => holatYoz({ sanoq: s }), dispose: () => { tirik = false; seq++; } };

  function ula(): void { const J = M.J, T = J.T; if (!T) return; for (const x of J.B) x.s = ulan(T.N, x.x, x.y, 160); for (const x of J.lo) x.s = ulan(T.N, x.x, x.y, 160); for (const x of J.qosh) x.s = ulan(T.N, x.x, x.y, 160); for (const a of J.A) a.s = ulan(T.N, a.x, a.y, 300); }
  function tarqat(): void { const J = M.J; if (!J.ah || J.hol.bino === 'kut') return; const q = odamlar(J.ah, J.B); J.ah.nuq = q.nuq; J.qosh = q.qosh; ula(); }
  function yangi(L: Tekis[]): void { yq = L; holatYoz({ yangi: L }); const J = M.J; if (!J.T) return; J.T = tarmoqQur(yollar, L, J.T.asl); J.oqim = null; ula(); }
  function oqimOl(): void {
    const J = M.J; if (J.oqim || !J.T) return; const g = J.ah;
    const W = g ? (p: XY): number => { const i = Math.round((p[0] - g.x0) / g.dx), j = Math.round((p[1] - g.y0) / g.dy), v = i < 0 || j < 0 || i >= g.nx || j >= g.ny ? 0 : g.v[j * g.nx + i] / g.ha; return .15 + (Number.isFinite(v) ? v / 50 : 0); } : undefined;
    J.oqim = flow(J.T.N, 1000, jalb, 180, 800, 7, W); ozgardi('oqim');
  }
  function narxOl(): void {
    const J = M.J, my = seq; if (narxIsh || J.narx || J.hol.narx !== 'kut') return; narxIsh = true; const k = 'kvartira';
    void loadNarx().then(d => { narxIsh = false; if (my !== seq) return; const C = (d.kat[k]?.['1000'] ?? []).map(q => { const r = tekis(hexRing(q[0], q[1], 1000), J.fr), [x, y] = markaz(r); return { x, y, n: q[2], m: q[3] ?? 0, r }; }), a = narxAt(d, k, J.c); J.narx = { d, k, cheg: breaks(d, k), katak: C, qator: C.filter(q => q.n > 0).map(q => q.m).sort((x, y) => x - y), shahar: d.shahar?.[k]?.[1] ?? null, bu: a.median ? { n: a.n, m: a.median, a: a.p25 ?? a.median, b: a.p75 ?? a.median } : null }; J.hol.narx = 'bor'; ozgardi('narx'); }, () => { narxIsh = false; if (my === seq) { J.hol.narx = 'xato'; ozgardi('narx'); } });
  }
  const lstQosh = (J: Joy, g: LstGrid): void => { const q = lstTor(g); J.lst ??= { yillar: g.years ?? [g.year], T: new Map(), ort: new Map(), uch: new Map(), landsat: g.src !== 'modis' }; J.lst.T.set(g.year, q.t); J.lst.ort.set(g.year, q.ort); let s = 0, n = 0; const [hx, hy] = J.yarim; for (let j = 0; j < q.t.ny; j++) for (let i = 0; i < q.t.nx; i++) { const x = q.t.x0 + i * q.t.dx - J.mk[0], y = q.t.y0 + j * q.t.dy - J.mk[1]; if (Math.abs(x) <= hx + q.t.dx / 2 && Math.abs(y) <= hy + q.t.dy / 2) { s += q.t.v[j * q.t.nx + i]; n++; } } J.lst.uch.set(g.year, n ? s / n : q.ort); };
  /** qolgan yillar bittalab: xarita va grafik toʻlib boradi */
  function yillar(): void {
    const J = M.J, L = J.lst, my = seq; if (yilIsh || !L || !L.landsat) return; yilIsh = true;
    void (async () => { for (const y of [...L.yillar].reverse()) { if (my !== seq) break; if (L.T.has(y)) continue; const g = await lstOl(J.c, y); if (my !== seq) break; if (g && g.year === y) lstQosh(J, g); else L.yillar = L.yillar.filter(x => x !== y); ozgardi('lst'); } yilIsh = false; })();
  }

  function yukla(): void {
    const J = M.J, my = ++seq, c = J.c, f = fetch.bind(globalThis), ol = <T,>(p: Promise<T>, nima: Nima, h: (keyof Joy['hol'])[], bor: (v: T) => void): void => void p.then(v => { if (my !== seq || !tirik) return; bor(v); ozgardi(nima); }, e => { if (my !== seq || !tirik) return; console.warn(`Joyshunos: ${nima}`, e); for (const k of h) J.hol[k] = 'xato'; if (nima === 'bino') tarqat(); ozgardi(nima); });
    yilIsh = false; yollar = [];
    ol(ctx.load(c, RB, () => undefined), 'bino', ['bino'], v => {
      const o = v.osm, ichki = (r: LngLat[]): boolean => !!J.lo.length && !!siteLL && inRing([r.reduce((a, q) => a + q[0], 0) / r.length, r.reduce((a, q) => a + q[1], 0) / r.length], siteLL);
      J.B = o.buildings.flatMap(x => (x.rings[0]?.length >= 3 && !ichki(x.rings[0]) ? bino(x.rings[0], x.h, J.fr) ?? [] : [])); J.yer = o.green.map(g => ({ k: g.kind, h: g.rings.map(r => tekis(r, J.fr)) })); J.havza = o.water.map(g => g.rings.map(r => tekis(r, J.fr)));
      J.suv = o.waterways.map(w => ({ p: chiziq(w.pts, J.fr), kichik: !/river|canal/.test(w.cls) })); J.temir = o.rails.map(w => chiziq(w.pts, J.fr)); nomli = o.roads.filter(r => r.name).map(r => ({ c: r.cls, p: chiziq(r.pts, J.fr), nom: r.name })); J.hol.bino = 'bor'; nomla(); tarqat(); if (!J.ah) ula();
    });
    ol(ctx.loadJoyPoi(c, RY - 700), 'yol', ['yol', 'xiz'], v => {
      yollar = v.roads.map(r => ({ cls: r.cls, f: r.f, pts: r.pts.map(p => J.fr.toLocal(p)) })); J.R = yollar.map(r => ({ c: r.cls, f: r.f, p: r.pts.flatMap(q => q) }));
      J.A = v.pois.map(p => { const q = J.fr.toLocal(p.at); return { k: p.kind, n: p.name || tr(XN[p.kind] ?? p.kind), x: q[0], y: q[1], s: null }; }); const W: Record<string, number> = { metro: 24, bekat: 6, savdo: 4, maktab: 3, poliklinika: 2, mtm: 1.5, dorixona: 1.5, sport: 1.5, mahalla: 1 }; jalb = [...J.A.map(a => ({ p: [a.x, a.y] as XY, w: W[a.k] ?? 1 })), ...(v.attr ?? []).map(a => ({ p: J.fr.toLocal(a.at), w: a.w }))];
      J.T = tarmoqQur(yollar, []); if (yq.length) J.T = tarmoqQur(yollar, yq, J.T.asl); J.hol.yol = 'bor'; J.hol.xiz = v.pErr ? 'xato' : 'bor'; nomla(); ula();
      const g = noiseGrid(yollar, RY, 40); J.shv = { nx: g.n, ny: g.n, x0: -RY, y0: -RY, dx: g.step, dy: g.step, v: Float32Array.from(g.v, x => (Number.isFinite(x) ? x : 35)) };
    });
    ol(loadTerrain(c, RY, bboxAround(c, RY * 1.1), f, 25), 'dem', ['dem'], v => { if (!v) { J.hol.dem = 'xato'; return; } J.dem = { nx: v.n, ny: v.n, x0: -v.radius, y0: -v.radius, dx: v.step, dy: v.step, v: v.h }; J.demS = { ...J.dem, v: silla(J.dem, 3, 2) }; J.U = relyefSon(J.demS, J.yarim[0], J.yarim[1], J.mk[0], J.mk[1]); J.hol.dem = 'bor'; });
    ol(lstOl(c), 'lst', ['lst'], v => { if (!v) { J.hol.lst = 'yoq'; return; } lstQosh(J, v); J.hol.lst = 'bor'; });
    const aho = async (): Promise<PopWin> => { if (tash(c)) { const w = await loadKadastr(f).then(g => kadWindow(g, c, RY + 600)).catch(() => null); if (w && popStats(w, c, 1000).aholi > 0) return w; }   // kadastr toʻri shahar chetida (masalan, Yangi Toshkent) boʻsh: 1 km da hech kim boʻlmasa, GHS-POP
    return readPop(c, RY + 600); };
    ol(aho(), 'ah', ['ah'], w => { const p = J.fr.toLocal([w.lon0 + w.dx / 2, w.lat0 - w.dy / 2]), q = J.fr.toLocal([w.lon0 + w.dx * 1.5, w.lat0 - w.dy * 1.5]); J.ah = { nx: w.w, ny: w.h, x0: p[0], y0: p[1], dx: q[0] - p[0], dy: q[1] - p[1], v: w.v, ha: cellHa(w, c[1]), cite: w.cite, nuq: [] }; J.hol.ah = 'bor'; J.oqim = null; tarqat(); });
    ol((async () => { const r = await f('./climate/uz_climate.json'); if (!r.ok) throw new Error(String(r.status)); return windAt(await r.json() as Climate, c[0], c[1]); })(), 'sham', ['sham'], a => { if (a.kind !== 'ok') { J.hol.sham = 'yoq'; return; } const p = a.s.rose.map(r => r.reduce((s, v) => s + v, 0)); J.sham = { s: a.s, p, k: p.indexOf(Math.max(...p)), km: a.km, src: a.src }; J.hol.sham = 'bor'; });
    void manzilOl(c).then(a => { if (my !== seq) return; if (a.nom && !b.loyiha) J.nom = a.nom; J.manzil = b.loyiha ? [a.nom, a.manzil].filter(Boolean).join(', ') : a.manzil; ozgardi('joy'); }, () => undefined);
  }
  let nomli: Kocha[] = [];
  /** nomlar kontekst yoʻllarida, tarmoq esa xizmat soʻrovida: oʻrtasi eng yaqin nomli koʻchadan olinadi */
  function nomla(): void { const J = M.J; if (!nomli.length || !J.R.length) return; const K = new Map<string, string>(); for (const r of nomli) for (let i = 0; i < r.p.length; i += 2) K.set(`${Math.round(r.p[i])},${Math.round(r.p[i + 1])}`, r.nom!); for (const r of J.R) { let n: string | undefined; for (let i = 0, t = 0; i < r.p.length && t < 2; i += 2) { const q = K.get(`${Math.round(r.p[i])},${Math.round(r.p[i + 1])}`); if (q && q === n) t = 2; else if (q) { n = q; t++; } } if (n) r.nom = n; } }
  function kochir(c: LngLat, nom = ''): void { if (siteLL && !inRing(c, siteLL)) { siteLL = null; try { localStorage.removeItem(scoped('kps_site')); } catch { /* */ } } yq = []; holatYoz({ c, site: siteLL, sanoq: [], yangi: [] }); M.J = nol(c, nom); nomli = []; jalb = []; narxIsh = false; yukla(); ozgardi('joy'); }
  yq = oqi()?.yangi ?? []; yukla(); return M;
}
/** nuqta uchastka ichidami (chegara boʻlmasa — markazdan 120 m) */
export const uchda = (J: Joy, x: number, y: number): boolean => (J.site ? ichida(J.site, x, y) : Math.hypot(x, y) < 120);
