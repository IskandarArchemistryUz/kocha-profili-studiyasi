/**
 * Joyshunos — kirish nuqtasi (app/joyshunos.html). Kanvasdagi «Joy-A» maketi:
 *   toʻliq ekranli xarita · chapda qatlamlar paneli (Yer, Iqlim, Shahar, Biznes) · oʻngda joy pasporti kartalari ·
 *   markazda tanlangan nuqta va piyoda doirasi · pastda soʻrov qatori.
 * Maʼlumot manbalari brauzerdan: AWS Terrain (relyef), EPW TMYx (shamol), OpenStreetMap / Overpass (xizmatlar, raqobatchilar).
 * Manbasi hali ulanmagan qatlamlar «Tez orada» (Iskandar, 2026-10-18: «birlamchi maʼlumot ololsak — beta, ololmasak — ishlab chiqib qoʻshamiz»).
 * Eski toʻliq asboblar (gis, shamol, posadka, ai) — panel pastidagi havolalar orqali ochiq qoladi (0-qoida).
 */
import { scoped, ctxProject, seedSite, projectHref } from '../core/projctx';
import { xizmatlarNav } from '../ui/xizmatlar';
import { queueSite } from '../core/joysite';
import { setSvcThumb, ringSvg } from '../storage/svcthumb';
import { svcWatch } from '../storage/cloud';
// 3b-1: loyiha ichida — holat oʻzgarsa, loyiha bulutda boʻlsa bulutga yuboriladi
{ const p = ctxProject(); if (p) svcWatch(p); }
import { userMenu } from '../ui/settings';   // 08.12: bitta Sozlamalar (til, tema, hisob)
import { sahnaBtn } from '../ui/sahna';
import { autoHideTop, topPinBtn } from '../ui/autohide';
import '../ui/ds2.css';
import './joy.css';
import type { Map as MLMap, GeoJSONSource, Marker } from 'maplibre-gl';
import type { LngLat } from '../core/doc';
import { isDark, onTheme } from '../ui/theme';
import { h, svgIcon, fmt, toast } from '../ui/dom';
import { kutYoz } from '../ui/kolba';
import { otishShu } from '../ui/otish';
import { svcGlow } from '../ui/backdrop';
import { mrBackBtn } from '../ui/mrback';
import { logoSvg } from '../ui/logo';
import { tr, tf, getLang, setLang, onLang } from '../i18n';
import { mapStyle, basePrefs, setBasePrefs, PALETTES, type CustomKey } from '../context/mapstyle';
import { initEsriKey } from '../context/esrikey';
import { geocode, type Place } from '../context/geocode';
import { bboxAround } from '../context/osm';
import { fetchGenplan, gpCat, GENPLAN_SITE, type Genplan, type GpZone } from '../context/genplan';
import { fetchKadastr, KADASTR_SITE, KD_TURI_COLORS, type Kadastr, type KdParcel } from '../context/kadastr';
import { rejaSum, parcelAt, kdCounts, gpFeatures, kdFeatures, gpLegend, parcelCol, zoneCol, strLabel, inCircle, clipCircle, RJ_KD_R, KD_TOIFA_COL, type GpStyle, type KdStyle } from './reja';
import { loadTerrain, TERRAIN_URL, type TerrainGrid } from '../context/tiles';
import { overpass } from '../context/load';
import { ContextManager } from '../context/manager';
import { joyRoadR, type PoiBundle } from '../context/poi';
import { frame as geoFrame } from '../core/geo';
import { distAt, snap as snapNet, type Net } from '../core/services';
import { walkNet, strictNet, reach, sssp, flow, flowAt, flowClass, noiseGrid, noiseAt, noiseShare, NOISE_BINS, WALK, type Reach } from './models';
import type { ContextBundle } from '../context/load';
import { projBuildings, withProject, type ProjBuildings } from './project';
import { narxCallouts, NIGHT_PAL, loadNarx, narxFC, narxAt, narxPolysFine, breaks as narxBreaks, NARX_PAL, sizeOf as narxSize, katOf, hasKat, isIjara, narxDp, type NarxData } from './narx';
import { loadLst, loadLstLandsat, lstStats, lstTile, parseCmap, LST_CMAP, LST_DEV_BINS, lstMean, bilinear, type LstGrid, type Px, heatSpots } from './heat';
import { SUN_DAYS_MAP, SUN_BINS, sunColor, sunPoints, sunStats, shadowOf } from './sunmap';
import { daySteps, insolation, sunPosition, localToUtcAt, type Prism } from '../core/sun';
import { placeOf, placeLabel, utcLabel, tzOffsetH } from '../core/place';
import type { XY } from '../core/geo';
import { cacheGet, cachePut, cacheDel } from '../storage/db';
import { svcDef, type Svc } from '../core/services';
import { AgentPanel, agentIntro, agentSeen, markAgentSeen, type Quick } from '../agent/panel';
import { agentConfig, agentApi } from '../agent/api';
import { joyTools, type JoyHost } from '../agent/tools-joy';
import { nearestStation, type Climate } from '../core/wind';
import { windAt, srcAttr, srcShort, type WindSrc, type GlobalSrc } from '../core/windsrc';
import { CATS, catQuery, circleRing, countPoi, dir8, distM, parseComp, slopeColor, slopeGrid, SLOPE_BINS, terrainStats, walkMin, windSummary, type Comp, type TerrainStats, type WindSum } from './analyze';
import { initStats } from '../core/stats';
import { toliqmi, toliqTanla } from '../ui/telefon/qurilma';
import { coinLabel, onPrices, useHeavy, freeMode } from '../account/pay';   // + yuklash darvozasi
import { layerIcon, GROUP_COL } from './layerIcons';
import { svcRows, normPois, newId, type AddedObj, type Own } from './added';
import { dropdown, sw as swc, seg } from '../ui/controls';
import { readPop, kadWindow, popStats, popDens, ghsCol, GHS_DENS, type PopWin } from './population';
import { HROM_SANA, hromNom } from '../core/uaaholi';
import { loadKadastr, kadCell, kadCovers, kadStats, eraCol, seiCol, densCol, seiCat, bldCol, KAD_ERA, KAD_ERA_MONO, KAD_SEI, KAD_DENS, KAD_CELL_HA, type KadGrid } from './kadastr';
import { windFlow, clipLine, windSpeedGrid, windStreaks } from './windflow';
import { view, viewPanel, rampColor, isolines, joinSegs, VIEW, PAL_DARK, PERSONA, PERSONA_ALL, WALK_MIN_PAL, SHADE_PAL, SHADE_BINS, WIND_FIELD_PAL, type LayerView } from './viewcfg';
import { wmFree, freeRaster, exportGate, isOwner } from '../core/wm';
import { skScan, skColor, SK_DIMS, SK_COL, SK_BINS, type SkResult, SK_SKIP } from './skaner';
import { privFeatures, privLayers, privDelete, privUpload, parseUpload, attachPriv, HH, type PrivData, type PrivLayer } from './shaxsiy';
import { buildIndex, isovist, polyline, walkSteps, walkAt, walkSum, type IsoIndex, type Iso, type Walk, type P2 } from './izovist';
import { recordVideo, type VidFmt, type VidScene } from './izovideo';
import { streetCenter, streetInit, streetLeft, streetRight, streetStrip, streetClick, streetLayers, streetPaint, streetHide, streetLegend, streetEnter, streetFinish, streetKey } from './streetui';
initStats('joy');

/* ---------------- qatlamlar ---------------- */
type Group = 'yer' | 'iqlim' | 'muhit' | 'shahar' | 'reja' | 'biznes';
type LayerId = 'boshreja' | 'uchastka' | 'relyef' | 'nishab' | 'yuza' | 'issiqlik' | 'quyosh' | 'shamol' | 'shovqin' | 'xizmat' | 'piyoda' | 'skaner' | 'izovist' | 'uylar' | 'oqim' | 'raqobat' | 'narx';
interface LayerDef { id: LayerId; g: Group; name: string; src: string; color: string; ready: boolean; beta?: boolean; /** 13.11: maʼlumot faqat Toshkent shahri uchun — qamrovdan tashqarida qatlam oʻchiq */ tash?: boolean }
const LAYERS: LayerDef[] = [
  { id: 'relyef', g: 'yer', name: 'Relyef', src: 'AWS Terrain', color: '#8b7a6a', ready: true },
  { id: 'nishab', g: 'yer', name: 'Nishab', src: 'relyefdan', color: '#eaa56b', ready: true },
  { id: 'yuza', g: 'yer', name: 'Yuza tasnifi', src: 'OSM', color: '#b9cfa6', ready: true, beta: true },
  { id: 'issiqlik', g: 'yer', name: 'Issiqlik oroli', src: 'yoʻldosh', color: '#d9503f', ready: true, beta: true },
  { id: 'quyosh', g: 'iqlim', name: 'Quyosh va soya', src: 'OSM', color: '#e8a317', ready: true },
  { id: 'shamol', g: 'iqlim', name: 'Shamol', src: 'EPW · ERA5', color: '#3f8f6b', ready: true },
  { id: 'shovqin', g: 'muhit', name: 'Shovqin', src: 'model', color: '#c2416b', ready: true, beta: true },
  { id: 'xizmat', g: 'shahar', name: 'Xizmatlar', src: 'OSM', color: '#2a9d8f', ready: true },
  { id: 'piyoda', g: 'shahar', name: 'Piyoda yetish', src: 'tarmoq', color: '#8a84d6', ready: true },
  { id: 'skaner', g: 'shahar', name: 'Ijtimoiy skaner', src: 'tarmoq', color: '#c0643a', ready: true, beta: true },
  { id: 'izovist', g: 'shahar', name: 'Koʻrinadigan joy', src: 'OSM', color: '#e08600', ready: true, beta: true },
  { id: 'uylar', g: 'shahar', name: 'Uylar va aholi', src: 'GHS-POP', color: '#d94801', ready: true, beta: true },
  // 17.12 (egasi): «Reja» — shahar bosh rejasi (Davlat shaharsozlik kadastri geoportali) va yer uchastkalari (open.ngis.uz); faqat maʼlumot bor joyda chiziladi
  { id: 'boshreja', g: 'reja', name: 'Bosh reja', src: 'geoportal', color: '#d0342c', ready: true, beta: true },
  { id: 'uchastka', g: 'reja', name: 'Yer uchastkalari', src: 'NGIS', color: '#5b7db1', ready: true, beta: true },
  { id: 'oqim', g: 'biznes', name: 'Odamlar oqimi', src: 'model', color: '#4c5bd4', ready: true, beta: true },
  { id: 'raqobat', g: 'biznes', name: 'Raqobatchilar', src: 'OSM', color: '#7a5a3c', ready: true },
  { id: 'narx', g: 'biznes', name: 'Uy narxlari', src: 'uybor.uz', color: '#a96833', ready: true, tash: true },
];
const GROUPS: [Group, string][] = [['yer', 'Yer'], ['iqlim', 'Iqlim'], ['muhit', 'Muhit'], ['shahar', 'Shahar'], ['reja', 'Reja'], ['biznes', 'Biznes']];
/** chap ustun belgilari — boshqa xizmatlardagidek chiziqli (22.12); guruh rangi qatlamlar roʻyxatida qoladi */
const GROUP_IC: Record<Group, string> = {
  yer: '<path d="M2 19l6-10 4 6 3-4 7 8z"/><path d="M8 9l1.6 2.6"/>',
  iqlim: '<path d="M10 14.5V4a2 2 0 1 1 4 0v10.5a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>',
  muhit: '<path d="M5 19C4 10 10 5 20 4c0 10-5 16-13 15.5"/><path d="M4 21c2-5 5-8 10-11"/>',
  shahar: '<path d="M3 20h18M5 20V10h5v10M10 20V4h6v16M16 20v-9h4v9M13 8v0M13 12v0M13 16v0"/>',
  reja: '<path d="M4 5h16v14H4zM10 5v14M10 12h10"/>',
  biznes: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
};
const SVC_KINDS: Svc[] = ['maktab', 'mtm', 'poliklinika', 'dorixona', 'savdo', 'sport', 'bekat', 'metro'];
const SVC_COL: Record<Svc, string> = { maktab: '#2f6da8', mtm: '#e08a3c', poliklinika: '#c2416b', dorixona: '#2b7449', savdo: '#8b4a9c', sport: '#0f8a7e', mahalla: '#6b6965', bekat: '#4c5bd4', metro: '#141414' };
const SVC_SHORT: Record<Svc, string> = { maktab: 'maktab', mtm: 'bogʻcha', poliklinika: 'poliklinika', dorixona: 'dorixona', savdo: 'savdo', sport: 'sport', mahalla: 'mahalla', bekat: 'bekat', metro: 'metro' };
const RADII = [300, 500, 800, 1250, 2000, 3000];   // 1250 m ≈ 15 daqiqa piyoda; 25.11 (egasi): 2–3 km
/** 25.11: shundan katta radius — haftalik bepul ogʻir hisob yoki tanga (server «area», 3 t.), har yangi nuqta uchun bir marta; 2 km gacha bepul */
const R_FREE = 2000;
const rLabel = (r: number) => (r >= 2000 ? `${r / 1000} km` : `${r} m`);
const paidKey = (c: LngLat) => `${c[0].toFixed(3)},${c[1].toFixed(3)}`;
const bigPaid = (c: LngLat): boolean => { try { return (JSON.parse(localStorage.getItem('joy-r3') || '[]') as string[]).includes(paidKey(c)); } catch { return false; } };
function markPaid(c: LngLat): void { try { const a = (JSON.parse(localStorage.getItem('joy-r3') || '[]') as string[]).filter(x => x !== paidKey(c)); a.push(paidKey(c)); localStorage.setItem('joy-r3', JSON.stringify(a.slice(-300))); } catch { /* */ } }
/** 3 km: shu nuqta uchun toʻlanganmi; yoʻq boʻlsa — haftalik bepul hisob yoki tanga (useHeavy oynasi). Bekor qilinsa — false */
async function bigOk(c: LngLat): Promise<boolean> { if (bigPaid(c)) return true; const ok = await useHeavy('area', `joy3:${paidKey(c)}`); if (ok) markPaid(c); return ok; }
const ACC = '#c0643a';   // --svc-joy

/* ---------------- holat (brauzerda saqlanadi) ---------------- */
interface State { siteSt?: SiteSt; /** issiqlik: tanlangan yil (Landsat arxivi 2013–…; yoʻq — oxirgisi) */ ly?: number; c: LngLat; r: number; on: LayerId[]; /** qatlam koʻrinishi: uslub, intensivlik, palitra */ v?: Record<string, LayerView>; /** faol (fokus) qatlam — xaritada toʻliq rangda, qolganlari xira */ act?: LayerId; cat: string; base: 'stil' | 'sat'; z?: number; site?: LngLat[] | null; sd?: number; sh?: number; /** tahlil turi: hudud (nuqta atrofi) yoki koʻcha (A → B) */ an?: 'hudud' | 'kocha'; /** E2: foydalanuvchi qoʻshgan obyektlar (bogʻcha, maktab…) — OSM da yoʻqlari */ added?: AddedObj[]; /** koʻrinadigan joy (izovist): radius, burchak, marshrut, kuzatuvchi nuqtasi, oʻtilgan yoʻl izi */ iz?: { R?: number; fov?: number; route?: LngLat[]; p?: LngLat; tr?: boolean } }
/** uchastka uslubi xaritada */
type SiteSt = 'kontur' | 'yashil' | 'shtrix' | 'yorug';
const DEF: State = { c: [69.2797, 41.3111], r: 500, on: ['relyef', 'shamol', 'xizmat', 'raqobat'], cat: 'cafe', base: 'stil' };
/** 3-PR (14.11): loyiha ichida (?p=) birinchi marta ochilyaptimi — u holda markaz va hudud loyiha uchastkasidan olinadi */
const FRESH = !!ctxProject() && (() => { try { return !localStorage.getItem(scoped('joy-state')); } catch { return false; } })();
const S: State = (() => {
  try { const o = JSON.parse(localStorage.getItem(scoped('joy-state')) || 'null'); if (o && Array.isArray(o.c)) return { ...DEF, ...o, on: (o.on as LayerId[]).filter(id => LAYERS.some(l => l.id === id && l.ready)) }; } catch { /* */ }
  return { ...DEF };
})();
const save = () => { try { localStorage.setItem(scoped('joy-state'), JSON.stringify(S)); } catch { /* */ } };
// 25.11: saqlangan 3 km toʻlanmagan nuqtada — 2 km dan ochiladi (oyna yuklanishda chiqmaydi; egasi/bepul rejimda — oʻzgarmaydi)
if (S.r > R_FREE && !bigPaid(S.c) && !freeMode()) S.r = R_FREE;
/** Toshkent shahri (kadastr va uybor.uz qamrovi) */
const TASH_BBOX = [69.12, 41.16, 69.48, 41.42] as const;
const inTash = (c: LngLat) => c[0] >= TASH_BBOX[0] && c[0] <= TASH_BBOX[2] && c[1] >= TASH_BBOX[1] && c[1] <= TASH_BBOX[3];
/** Qatlam shu nuqtada ishlaydimi: tayyor va (Toshkentga bogʻliq boʻlsa) nuqta Toshkentda */
const here = (l: LayerDef) => l.ready && (!l.tash || inTash(S.c));
/** 01.12: xaritani chizish paytida (paintH) — faqat shu qatlamlar «yoqilgan» hisoblanadi; boshqa paytda null (S.on) */
let PAINT: LayerId[] | null = null;
const isOn = (id: LayerId) => (PAINT ?? S.on).includes(id) && here(LAYERS.find(l => l.id === id)!);   // yoqilgan, lekin qamrovdan tashqarida — oʻchiq hisoblanadi (holat saqlanadi)
/** 01.12 (egasi: «barcha maʼlumotni olish maksimal qulay boʻlsin»): shu nuqtada ishlaydigan barcha qatlamlar — bitta bosishda.
 *  «Koʻrinadigan joy» kirmaydi: u kuzatuvchi nuqtasi yoki marshrutni tanlashni talab qiladi. */
const allIds = (): LayerId[] => LAYERS.filter(l => here(l) && l.id !== 'izovist').map(l => l.id);
/** Koʻp qatlam yoqilganda (4 tadan ortiq) xaritada faqat faol qatlam chiziladi: 13 ta xira qatlam ustma-ust tushib xaritani oʻqib boʻlmas qilardi.
 *  Qolganlari oʻchmaydi — natijasi yorliqlarda, albom va hisobotda; yorliq yoki belgini bosish — oʻsha qatlamni xaritaga chiqaradi. */
const SOLO_N = 4;
const solo = (): boolean => S.on.filter(id => LAYERS.some(l => l.id === id && here(l))).length > SOLO_N;
/** Faol qatlam: tanlangani yoqilgan boʻlsa — u, aks holda oxirgi yoqilgani */
/** 25.11: xizmat obyektlari holati — yoʻllar keldi, obyektlar yuklanmagan boʻlsa xato (piyoda / oqim / shovqin baribir ishlaydi) */
const poiLd = (): Ld<unknown> => (D.poi.st === 'ok' && D.poi.v?.pErr ? { st: 'err', err: tf('Xizmat obyektlari yuklanmadi (${e})', { e: D.poi.v.pErr }) } : D.poi);
const actId = (): LayerId | undefined => (S.act && isOn(S.act) ? S.act : [...S.on].reverse().find(id => LAYERS.some(l => l.id === id && l.ready)));
const FOCUS_DIM = 0.3;
let viewOpen = (() => { try { return localStorage.getItem('joy-view-open') !== '0'; } catch { return true; } })();   // prototipdagidek sukut boʻyicha ochiq
const V = (id: LayerId) => view(S.v, id);
/** Piyoda: tanlangan persona (1-oʻq) va koʻrinish (2-oʻq: oraliq | daqiqa) */
const pers = () => V('piyoda').st.split('|')[0], walkMode = () => V('piyoda').st.split('|')[1];
function setView(id: LayerId, p: LayerView, live?: boolean): void {
  S.v = { ...S.v, [id]: { ...S.v?.[id], ...p } };
  heatKey = noiseKey = slopeKey = ''; isoKey = ''; gipsKey = '';
  if (id === 'piyoda' && p.st) computeNet();
  paint();
  if (!live) { save(); renderRight(); }
}
let isoKey = '', gipsKey = '';
let roseK = 1;

/* ---------------- maʼlumot (har nuqta uchun) ---------------- */
type Ld<T> = { st: 'idle' | 'load' | 'ok' | 'err'; v?: T; err?: string };
const D: { narx: Ld<NarxData>; addr: Ld<string>; ter: Ld<{ g: TerrainGrid; s: TerrainStats }>; poi: Ld<PoiBundle & { pErr?: string; rSrc?: 'ofm' | 'overpass' }>; comp: Ld<Comp[]>; gp: Ld<Genplan>; kd: Ld<Kadastr>; wind: Ld<{ w: WindSum; name: string; km: number; bins: number[]; far: boolean; src: WindSrc; pending?: GlobalSrc }>; lst: Ld<LstGrid> } =
  { narx: { st: 'idle' }, addr: { st: 'idle' }, ter: { st: 'idle' }, poi: { st: 'idle' }, comp: { st: 'idle' }, gp: { st: 'idle' }, kd: { st: 'idle' }, wind: { st: 'idle' }, lst: { st: 'idle' } };
/** «Reja»: xaritada tanlangan zona yoki uchastka (kartada pasport) */
let rjSel: { k: 'gp' | 'kd'; i: number } | null = null;
let gpKey = '', kdKey = '', rjSelKey = '';
/** Kadastr 50 m toʻri (butun shahar uchun bitta fayl, nuqtaga bogʻliq emas) */
let KAD: Ld<KadGrid> = { st: 'idle' };
/** Aholi oynasi (13.11): Toshkentda — kadastr 50 m, boshqa joyda — global GHS-POP (90 m); kalit — markaz|radius */
let POP: Ld<PopWin> & { key?: string } = { st: 'idle' };
const popKey = () => `${S.c.join()}|${Math.max(S.r, 500)}`;
function loadPop(): void {
  const k = popKey(); if (POP.key === k && POP.st !== 'idle') return;
  const c = S.c, R = Math.max(S.r, 500) * 1.3;
  if (inTash(c)) {   // shaharning oʻz batafsil maʼlumoti ustun
    if (KAD.v) { const w = kadWindow(KAD.v, c, R); POP = w ? { st: 'ok', v: w, key: k } : { st: 'err', err: 'kadastr', key: k }; if (mode === 'axo') axBuild(); return; }
    if (KAD.st !== 'err') { loadKad(); return; }   // kadastr kelgach qayta chaqiriladi
  }
  POP = { st: 'load', key: k };
  readPop(c, R).then(v => { if (POP.key !== k) return; POP = { st: 'ok', v, key: k }; computeNet(); renderRight(); paint(); if (mode === 'axo') axBuild(); },
    e => { if (POP.key !== k) return; POP = { st: 'err', err: (e as Error).message || String(e), key: k }; renderRight(); });
}
function loadKad(): void {
  if (KAD.st !== 'idle') return;
  KAD = { st: 'load' };
  loadKadastr(fetch.bind(globalThis)).then(v => { KAD = { st: 'ok', v }; POP = { st: 'idle' }; if (isOn('uylar') || isOn('oqim') || (mode === 'axo' && axo?.vis.aholi)) loadPop(); computeNet(); renderRight(); paint(); },
    e => { KAD = { st: 'err', err: (e as Error).message || String(e) }; POP = { st: 'idle' }; if (isOn('uylar') || isOn('oqim') || (mode === 'axo' && axo?.vis.aholi)) loadPop(); renderRight(); });
}
const ctx = new ContextManager();
/** Tarmoq modellari (piyoda, oqim, shovqin) — xizmatlar soʻrovidagi yoʻllardan, nuqta oʻzgarganda qayta */
type NetM = { pers?: string; key: string; net: Net; strict: Net; flowSrc?: string; fr: ReturnType<typeof geoFrame>; reach?: Reach; flow?: Float32Array; noise?: { n: number; step: number; v: Float32Array; R: number }; near?: Partial<Record<Svc, number>>; /** 24.11: hisobi xato bergan model — qayta urinilmaydi, kartada xato va «Qayta urinish» */ err?: Partial<Record<NmJob, { msg: string; k: string }>> };
type NmJob = 'reach' | 'flow' | 'noise';
let NM: NetM | null = null, nmBusy = false;
function netModels(): NetM | null {
  const pb = D.poi.v; if (!pb) return null;
  const key = `${S.c.join()}|${S.r}`;
  if (NM?.key.startsWith(S.c.join() + '|')) { if (NM.key !== key) { NM.key = key; NM.flow = undefined; NM.noise = undefined; if (NM.err) { NM.err.flow = undefined; NM.err.noise = undefined; } } }
  else { const fr = geoFrame(S.c), rs = pb.roads.map(r => ({ cls: r.cls, f: r.f, pts: r.pts.map(p => fr.toLocal(p)) })), net = walkNet(rs); NM = { key, fr, net, strict: strictNet(net, rs) }; }
  return NM;
}
/** Ogʻir hisoblar navbat bilan (UI qotmasin) */
function computeNet(): void {
  const m = netModels(); if (!m || nmBusy) return;
  if (m.reach && m.pers !== pers()) m.reach = undefined;
  if (m.flow && m.flowSrc !== flowSrc()) m.flow = undefined;   // aholi/bino maʼlumoti keyin kelsa — oqim qayta
  // xato bergan hisob oʻsha kirish bilan qayta urinilmaydi (persona / aholi manbasi oʻzgarsa — yangi urinish)
  const ek = (j: NmJob) => (j === 'reach' ? pers() : j === 'flow' ? flowSrc() : ''), bad = (j: NmJob) => m.err?.[j]?.k === ek(j);
  const job: NmJob | null = isOn('piyoda') && !m.reach && !bad('reach') ? 'reach' : isOn('oqim') && !m.flow && !bad('flow') ? 'flow' : isOn('shovqin') && !m.noise && !bad('noise') ? 'noise' : null; if (!job) return;
  nmBusy = true;
  setTimeout(() => {
    try {
      const pb = D.poi.v!;
      if (job === 'reach') {
        const st = pers(), f = PERSONA[st]?.v / 5 || 1;
        if (st === 'hammasi') {   // har band — bitta persona guruhi, 10 daqiqa; sekin guruhlar trassa/estakadadan yurmaydi (qattiq tarmoq)
          const mins = PERSONA_ALL.map(p => 10 * p.v / 5), N = reach(m.net, mins), Sr = reach(m.strict, mins), nS = PERSONA_ALL.findIndex(p => !p.ids.some(i => STRICT.has(i)));
          for (let s2 = 0; s2 < N.seg.length; s2++) { const b = Sr.seg[s2]; N.seg[s2] = b >= 0 && b < nS ? b : N.seg[s2] >= 0 ? Math.max(N.seg[s2], nS) : -1; }
          for (let i = 0; i < nS; i++) { N.area[i] = Sr.area[i]; N.km[i] = Sr.km[i]; }
          m.reach = N; m.reach.mins = PERSONA_ALL.map(() => 10);
        } else { m.reach = reach(STRICT.has(st) ? m.strict : m.net, [5, 10, 15].map(x => x * f)); m.reach.mins = [5, 10, 15]; }
        const rn = st !== 'hammasi' && STRICT.has(st) ? m.strict : m.net;
        m.pers = st;
        const near: Partial<Record<Svc, number>> = {};
        for (const k of ['bekat', 'metro', 'maktab', 'mtm', 'dorixona', 'savdo'] as Svc[]) { let best = Infinity; for (const p of normPois(pb.pois, S.added ?? [])) if (p.kind === k) best = Math.min(best, distAt(rn, m.reach.D, m.fr.toLocal(p.at))); if (Number.isFinite(best)) near[k] = best; }   // E2: hisobga kiritilgan qoʻshilganlar ham
        m.near = near;
      } else if (job === 'flow') {
        // 13.11: metro, savdo markazi, bozor, ovqatlanish joylari kuchliroq tortadi; boshlangʻich nuqtalar — aholi/qavat maydoni zich joydan
        const W: Partial<Record<Svc, number>> = { metro: 24, bekat: 6, savdo: 4, maktab: 3, poliklinika: 2, mtm: 1.5, dorixona: 1.5, sport: 1.5, mahalla: 1 };
        const at = [...pb.pois.map(p => ({ p: m.fr.toLocal(p.at), w: W[p.kind] ?? 1 })), ...(pb.attr ?? []).map(a => ({ p: m.fr.toLocal(a.at), w: a.w }))];
        m.flowSrc = flowSrc(); m.flow = flow(m.net, Math.max(S.r, 500) * 1.2, at, 180, 800, 7, originW(m.fr));
      } else {
        const R = S.r, roads = pb.roads.map(r => ({ cls: r.cls, pts: r.pts.map(p => m.fr.toLocal(p)) }));
        m.noise = { ...noiseGrid(roads, R, Math.max(8, R / 55)), R };
      }
    } catch (e) { console.warn('Joyshunos model', e); m.err = { ...m.err, [job]: { msg: (e as Error).message || String(e), k: ek(job) } }; }   // avval: xatoda oʻzini cheksiz qayta chaqirardi
    nmBusy = false; renderRight(); paint(); computeNet();
  }, 30);
}
/** Qattiq tarmoq bilan yuradigan personalar (13.11): trassa va estakadadan yurmaydi */
const STRICT = new Set(['bola', 'qariya', 'arava', 'homilador']);
const flowSrc = () => `${POP.v ? POP.key + POP.v.src : ''}|${axBundle ? 'b' + axBundle.key : ''}`;
/** Oqim boshlanadigan joy vazni: aholi oynasi (Toshkentda — kadastr 50 m, boshqa joyda — GHS-POP 90 m); yuklanmagan boʻlsa — atrofdagi binolar qavat maydoni (OSM), boʻlmasa — teng */
function originW(fr: ReturnType<typeof geoFrame>): ((p: XY) => number) | undefined {
  const pw = POP.st === 'ok' && POP.key === popKey() ? POP.v : undefined;
  if (pw) return p => { const [lon, lat] = fr.toGeo(p), d = popDens(pw, lon, lat); return 0.15 + (Number.isFinite(d) ? d / 50 : 0); };   // kishi/ga
  const bs = axBundle?.b.osm.buildings; if (!bs?.length) return undefined;
  const C = 60, cell = new Map<string, number>();
  for (const b of bs) { const r = b.rings[0]; if (!r || r.length < 3) continue; const L = r.map(q => fr.toLocal(q)); let a = 0, cx = 0, cy = 0; for (let i = 0, j = L.length - 1; i < L.length; j = i++) a += L[j][0] * L[i][1] - L[i][0] * L[j][1]; for (const q of L) { cx += q[0]; cy += q[1]; } const k = `${Math.floor(cx / L.length / C)},${Math.floor(cy / L.length / C)}`; cell.set(k, (cell.get(k) ?? 0) + Math.abs(a / 2) * Math.max(1, Math.round((b.h || 6) / 3))); }
  return p => { let v = 0; const ci = Math.floor(p[0] / C), cj = Math.floor(p[1] / C); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) v += cell.get(`${ci + i},${cj + j}`) ?? 0; return 0.15 + v / 20000; };
}
/* ---------- ijtimoiy skaner (12.11): har bino uchun xizmatlarga piyoda yetish bali — skaner.ts ---------- */
let SK: { key: string; res: SkResult; rings: LngLat[][]; area: number[]; h: number[] } | null = null, skBusy = false, skSel: number | null = null;
/** 01.12: hisob xatosi — oʻsha kirish bilan qayta urinilmaydi (avval paint → computeSk → xato → paint … aylanardi), kartada xato */
let skErr: { key: string; msg: string } | null = null;
function computeSk(): void {
  if (!isOn('skaner') || skBusy) return;
  const pb = D.poi.v, b = axBundle?.b; if (!pb || !b || pb.pErr) return;   // 25.11: obyektlarsiz skaner hamma binoga 0 berardi
  const m = netModels(); if (!m) return;
  const key = `${m.key}|${axBundle!.key}|${(S.added ?? []).filter(x => x.norm).map(x => x.id).join()}`;
  if (SK?.key === key || skErr?.key === key) return;
  skBusy = true;
  setTimeout(() => {
    try {
      const fr = m.fr, rings: LngLat[][] = [], loc: [number, number][][] = [], area: number[] = [], hh: number[] = [], wt: number[] = [];
      for (const bd of b.osm.buildings) { const r = bd.rings[0]; if (!r || r.length < 3 || SK_SKIP.test(bd.kind)) continue; /* 24.11: garaj, ombor, maktabning oʻzi — baholanmaydi */ const L = r.map(p => fr.toLocal(p) as [number, number]); const cx = L.reduce((a, p) => a + p[0], 0) / L.length, cy = L.reduce((a, p) => a + p[1], 0) / L.length; if (Math.hypot(cx, cy) > S.r) continue; const a = ringArea(r); if (a < 12) continue; rings.push(r); loc.push(L); area.push(a); hh.push(bd.h); wt.push(a * Math.max(1, Math.round((bd.h || 3) / 3))); /* vazn — qavat maydoni */ }
      const pois: Partial<Record<Svc, [number, number][]>> = {};
      for (const p of normPois(pb.pois, S.added ?? [])) (pois[p.kind] ??= []).push(fr.toLocal(p.at) as [number, number]);
      SK = { key, res: skScan(m.net, loc, pois, wt), rings, area, h: hh }; skSel = null; skErr = null;
    } catch (e) { console.warn('Joyshunos skaner', e); skErr = { key, msg: (e as Error).message || String(e) }; }
    skBusy = false; renderRight(); paint();
  }, 30);
}
/* ---------- shaxsiy maʼlumot (12.11, faqat egasi): oʻz binolar maʼlumoti skanerga avtomatik ulanadi — shaxsiy.ts ---------- */
let PV: { key: string; st: 'load' | 'ok' | 'err'; d?: PrivData; err?: string } | null = null;
let PVA: { key: string; a: ReturnType<typeof attachPriv> } | null = null;
let pvLayers: PrivLayer[] | null = null, pvMsg = '', pvSrc = '';
function loadPv(): void {
  if (!isOwner() || !(isOn('skaner') || isOn('uylar'))) return;   // 13.11: «Uylar va aholi» — egasi uchun bino darajasi
  const key = `${S.c.join()}|${S.r}`; if (PV?.key === key) return;
  const b = bboxAround(S.c, S.r + 100), my = PV = { key, st: 'load' };
  privFeatures([b[1], b[0], b[3], b[2]]).then(d => { if (PV === my) { PV = { key, st: 'ok', d }; renderRight(); } }, e => { if (PV === my) { PV = { key, st: 'err', err: (e as Error).message }; renderRight(); } });
  if (!pvLayers) privLayers().then(l => { pvLayers = l; renderRight(); }, () => { pvLayers = []; });
}
/** «Uylar va aholi» — egasi uchun bino darajasi (shaxsiy qatlam): faqat toʻliq doira ichidagi binolar */
function kadOwnerFeats(): { fc: ReturnType<typeof fc>; n: number; aholi: number } | null {
  if (!isOwner() || PV?.st !== 'ok' || !PV.d?.features.length) return null;
  const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132, st = V('uylar').st, out: unknown[] = []; let aholi = 0;
  for (const f of PV.d.features) {
    const polys = (f.g.type === 'Polygon' ? [f.g.coordinates] : f.g.coordinates) as number[][][][];
    if (!polys.every(pl => pl.every(r => r.every(([x, y]) => Math.hypot((x - S.c[0]) * kx, (y - S.c[1]) * ky) <= S.r)))) continue;
    const p = f.p, pz = (p.xonadon ?? 0) * 3.54, col = st === 'yosh' ? eraCol(p.yil ?? 0, V('uylar').p === 1) : st === 'seysmik' ? seiCol(seiCat(p.yil, p.devor)) : bldCol(pz);
    aholi += pz; if (!col) continue;
    out.push({ type: 'Feature', properties: { col }, geometry: f.g });
  }
  return { fc: fc(out as never), n: out.length, aholi: Math.round(aholi) };
}
/** Skaner binolariga ulangan shaxsiy obyektlar (kesh) */
function pvAttach(): ReturnType<typeof attachPriv> | null {
  if (!SK || PV?.st !== 'ok' || !PV.d?.features.length) return null;
  const key = `${SK.key}|${PV.key}|${PV.d.features.length}`;
  if (PVA?.key !== key) PVA = { key, a: attachPriv(SK.rings, SK.area, PV.d) };
  return PVA.a;
}
const pvSource = (l: number) => PV?.d?.layers.find(x => x.id === l)?.source ?? '';
function pvUploadPick(): void {
  const inp = h('input', { type: 'file', accept: '.geojson,.json,application/geo+json,application/json', hidden: true }) as HTMLInputElement;
  inp.addEventListener('change', async () => {
    const f = inp.files?.[0]; inp.remove(); if (!f) return;
    const src = pvSrc.trim(); if (!src) { pvMsg = tr('Manba nomini yozing — u pasportda raqam yonida chiqadi.'); renderRight(); return; }
    try {
      const { features, dropped } = parseUpload(await f.text());
      pvMsg = tr('Yuklanmoqda…'); renderRight();
      const r = await privUpload(f.name.replace(/\.(geo)?json$/i, '').slice(0, 80), src, features, (a, n) => { pvMsg = tf('Yuklanmoqda: ${a} / ${n}', { a: fmt(a), n: fmt(n) }); const el = document.getElementById('joyPvMsg'); if (el) el.textContent = pvMsg; });
      pvMsg = tf('Yuklandi: ${n} ta obyekt.', { n: fmt(r.added) }) + (dropped.length ? ` ${tf('Olinmagan ustunlar: ${c}', { c: dropped.slice(0, 8).join(', ') })}` : '');
      pvLayers = null; PV = null; loadPv();
    } catch (e) { pvMsg = `${tr('Yuklanmadi')}: ${tr((e as Error).message)}`; }
    renderRight();
  });
  document.body.append(inp); inp.click();
}
/* ---------- koʻrinadigan joy (13.11): izovist — yoʻlovchi nimani koʻradi — izovist.ts; kanvas «Joyshunos» K0–K2 ---------- */
const IZ_COL = '#ff9900', IZ_RS = [50, 100, 150, 200], IZ_FOVS = [120, 200, 360], IZ_THR = 1000;
const izR = () => S.iz?.R ?? 100, izFov = () => S.iz?.fov ?? 200;
const izMode = (): 'nuqta' | 'marshrut' | 'maydon' => { const st = V('izovist').st; return st === 'marshrut' || st === 'maydon' ? st : 'nuqta'; };
const izOpt = () => ({ R: izR(), fov: izMode() === 'marshrut' ? izFov() : 360, clip: S.r });
/** Binolar indeksi: kontekst toʻplamidan, doira atrofida */
let IX: { key: string; ix: IsoIndex; fr: ReturnType<typeof geoFrame> } | null = null;
function izIndex(): typeof IX {
  const b = axBundle?.b; if (!b) return null;
  const key = `${axBundle!.key}|${S.r}`; if (IX?.key === key) return IX;
  const fr = geoFrame(S.c), lim = S.r + 60, rings: P2[][] = [];
  for (const bd of b.osm.buildings) { const r = bd.rings[0]; if (!r || r.length < 3) continue; const L = r.map(p => fr.toLocal(p) as P2); if (L.some(q => Math.hypot(q[0], q[1]) <= lim)) rings.push(L); }
  IX = { key, ix: buildIndex(rings), fr };
  return IX;
}
/** Marshrut boʻylab hisob (boʻlaklab, UI qotmasin) */
let WK: { key: string; w: Walk; pl: ReturnType<typeof polyline>; N: number; done: number } | null = null;
let izMkKey = '';
let izD = 0, izPlaying = false, izSpeed = 1, izRaf = 0, izLast = 0, izKey = '';
const IZ_SEC = 20;   // 1× — butun yoʻl 20 soniyada
function izSetRoute(pts: LngLat[]): void {
  const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132, lim = S.r * 0.98;
  // marshrut tahlil doirasidan chiqmaydi: tashqaridagi nuqtalar doira chetiga tortiladi
  const r = pts.map(p => { const x = (p[0] - S.c[0]) * kx, y = (p[1] - S.c[1]) * ky, d = Math.hypot(x, y); return d <= lim ? p : [S.c[0] + x / d * lim / kx, S.c[1] + y / d * lim / ky] as LngLat; });
  S.iz = { ...S.iz, route: r }; save(); WK = null; izD = 0; izStop(); renderRight(); paint();
}
/* ---------- Maydon rejimi (13.11, kanvas K3): har katakdan 360° koʻrinish maydoni — VGA (Turner, 2001) ---------- */
const VGA_COLS = ['#2b2d6e', '#5a4fa0', '#c45a8a', '#f39a52', '#ffe7a3'];
const VGA_MAXPTS = 14_000;
let VG: { key: string; step: number; nx: number; vals: Float32Array; done: number; img?: { url: string; coords: [number, number][] }; st?: { p10: number; med: number; p90: number; vmax: number; n: number } } | null = null;
let vgaKey = '';
function computeVga(): void {
  if (!isOn('izovist') || izMode() !== 'maydon') return;
  const X = izIndex(); if (!X) return;
  const key = `${X.key}|${izR()}`; if (VG?.key === key) return;
  const r = S.r, step = Math.max(4, Math.ceil(Math.sqrt(Math.PI * r * r / VGA_MAXPTS))), nx = Math.floor(2 * r / step) + 1;
  const vals = new Float32Array(nx * nx).fill(NaN), vg = VG = { key, step, nx, vals, done: 0 };
  const o = { R: izR(), fov: 360, rays: 361, clip: r }, N = nx * nx;
  const run = () => {
    if (VG !== vg) return;
    const t0 = performance.now();
    while (vg.done < N && performance.now() - t0 < 24) {
      const i = vg.done++, o0 = (nx - 1) * step / 2, x = -o0 + (i % nx) * step, y = o0 - Math.floor(i / nx) * step;
      if (x * x + y * y > r * r) continue;
      const iso = isovist(X.ix, [x, y], 0, o); if (!iso.inside) vals[i] = iso.area;
    }
    if (vg.done < N) { const el = document.getElementById('izProg'); if (el) el.textContent = tf('Hisoblanmoqda… ${p} %', { p: Math.round(vg.done / N * 100) }); setTimeout(run, 0); return; }
    vgaImage(vg); renderRight(); paint();
  };
  setTimeout(run, 0);
}
/** Rastr: boʻsh kataklar (bino ichi) qoʻshnilari bilan toʻldiriladi (chetda oq dogʻ qolmasin), 4× silliq kattalashtiriladi, so‘ng binolar va doira bilan aniq kesiladi */
function vgaImage(vg: NonNullable<typeof VG>): void {
  const { nx, vals, step } = vg, v = Array.from(vals).filter(a => !Number.isNaN(a)).sort((a, b) => a - b);
  if (!v.length) { vg.st = { p10: NaN, med: NaN, p90: NaN, vmax: 1, n: 0 }; return; }
  const q = (p: number) => v[Math.min(v.length - 1, Math.floor(p * v.length))];
  vg.st = { p10: q(0.1), med: q(0.5), p90: q(0.9), vmax: Math.max(1, q(0.97)), n: v.length };
  let a = Float32Array.from(vals);
  for (let pass = 0; pass < 80; pass++) {   // boʻsh katakni qoʻshnilar oʻrtachasi bilan toʻldirish
    const b = Float32Array.from(a); let left = 0;
    for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (!Number.isNaN(a[k])) continue; let s = 0, c = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= nx) continue; const w = a[jj * nx + ii]; if (!Number.isNaN(w)) { s += w; c++; } }
      if (c) b[k] = s / c; else left++; }
    a = b; if (!left) break;
  }
  const rgb = VGA_COLS.map(c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]);
  const sm = document.createElement('canvas'); sm.width = sm.height = nx;
  const g = sm.getContext('2d')!, im = g.createImageData(nx, nx);
  for (let k = 0; k < nx * nx; k++) { const val = a[k]; if (Number.isNaN(val)) continue;
    const t = Math.max(0, Math.min(1, val / vg.st.vmax)) * (rgb.length - 1), i0 = Math.min(rgb.length - 2, Math.floor(t)), f = t - i0;
    for (let c = 0; c < 3; c++) im.data[k * 4 + c] = Math.round(rgb[i0][c] + (rgb[i0 + 1][c] - rgb[i0][c]) * f); im.data[k * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
  const big = document.createElement('canvas'), px = nx * 4; big.width = big.height = px;
  const G = big.getContext('2d')!; G.imageSmoothingEnabled = true; G.imageSmoothingQuality = 'high'; G.drawImage(sm, 0, 0, px, px);
  G.globalCompositeOperation = 'destination-in'; G.beginPath(); G.arc(px / 2, px / 2, (S.r / step) * 4 + 2, 0, Math.PI * 2); G.fill();
  const h0 = (nx - 1) * step / 2 + step / 2, sc = px / (2 * h0);
  if (IX) { G.globalCompositeOperation = 'destination-out'; G.beginPath();   // binolar ichi shaffof — rang faqat koʻcha boʻshligʻida
    for (const r of IX.ix.rings) r.forEach((q, i) => { const X = (q[0] + h0) * sc, Y = (h0 - q[1]) * sc; if (i) G.lineTo(X, Y); else G.moveTo(X, Y); });
    G.fill('nonzero'); }
  G.globalCompositeOperation = 'source-over';
  const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132;
  vg.img = { url: big.toDataURL(), coords: [[S.c[0] - h0 / kx, S.c[1] + h0 / ky], [S.c[0] + h0 / kx, S.c[1] + h0 / ky], [S.c[0] + h0 / kx, S.c[1] - h0 / ky], [S.c[0] - h0 / kx, S.c[1] - h0 / ky]] };
}
const vgaReady = () => !!VG && VG.key === `${IX?.key}|${izR()}` && !!VG.img;
/** Bosilgan nuqtadagi qiymat (kartada) */
function vgaAt(c: LngLat): number { const vg = VG; if (!vg || !IX) return NaN; const [x, y] = IX.fr.toLocal(c); const o0 = (vg.nx - 1) * vg.step / 2, i = Math.round((x + o0) / vg.step), j = Math.round((o0 - y) / vg.step); return i >= 0 && j >= 0 && i < vg.nx && j < vg.nx ? vg.vals[j * vg.nx + i] : NaN; }
function computeIz(): void {
  if (!isOn('izovist')) { izStop(); return; }
  if (izMode() === 'maydon') { computeVga(); return; }
  if (izMode() !== 'marshrut') return;
  const r = S.iz?.route, X = izIndex(); if (!r || r.length < 2 || !X) return;
  const key = `${X.key}|${r.map(p => p.join()).join(';')}|${izR()}|${izFov()}`;
  if (WK?.key === key) return;
  const pl = polyline(r.map(p => X.fr.toLocal(p) as P2)), N = walkSteps(pl.L, 1, 700), o = izOpt();
  const w: Walk = { d: new Float64Array(N), area: new Float64Array(N), open: new Float64Array(N), comp: new Float64Array(N), L: pl.L };
  const wk = WK = { key, w, pl, N, done: 0 }; izD = 0; izStop();
  const step = () => {
    if (WK !== wk) return;
    const t0 = performance.now();
    while (wk.done < N && performance.now() - t0 < 24) { walkAt(X.ix, pl, o, w, wk.done, N); wk.done++; }
    if (wk.done < N) { const el = document.getElementById('izProg'); if (el) el.textContent = tf('Hisoblanmoqda… ${p} %', { p: Math.round(wk.done / N * 100) }); setTimeout(step, 0); }
    else { renderRight(); paint(); }
  };
  setTimeout(step, 0);
}
const izReady = () => !!WK && WK.done >= WK.N;
/** Joriy koʻrinish (kesh) */
let izC: { key: string; iso: Iso; at: P2 } | null = null;
function izCur(): { key: string; iso: Iso; at: P2 } | null {
  if (!isOn('izovist')) return null;
  const X = izIndex(); if (!X) return null;
  const nq = izMode() !== 'marshrut';
  if (izMode() === 'maydon' && !S.iz?.p) return null;
  if (!nq && !izReady()) return null;
  const at: P2 = nq ? X.fr.toLocal(S.iz?.p ?? S.c) as P2 : WK!.pl.at(izD);
  const key = `${X.key}|${nq ? `n|${at.join()}` : `${WK!.key}|${izD.toFixed(2)}`}|${izR()}|${izFov()}`;
  if (izC?.key !== key) izC = { key, at, iso: isovist(X.ix, at, nq ? 0 : WK!.pl.heading(izD), izOpt()) };
  return izC;
}
/** Oʻtilgan yoʻl izi: 12 ta teng oraliqdagi koʻrinish (kesh) */
let izTrail: { key: string; polys: P2[][] } | null = null;
function izTrailPolys(all = false): P2[][] {
  const X = izIndex(); if (!X || !izReady() || S.iz?.tr === false) return [];
  const key = `${WK!.key}`; if (izTrail?.key !== key) {
    const polys: P2[][] = [], L = WK!.pl.L;
    for (let i = 0; i <= 12; i++) { const d = L * i / 12; polys.push(isovist(X.ix, WK!.pl.at(d), WK!.pl.heading(d), izOpt()).poly); }
    izTrail = { key, polys };
  }
  return all ? izTrail.polys : izTrail.polys.filter((_, i) => WK!.pl.L * i / 12 <= izD);
}
function paintIz(m: MLMap): void {
  if (!m.getSource('joy-iz')) return;
  if (m.getLayer('joy-izv')) {
    const show = isOn('izovist') && izMode() === 'maydon' && vgaReady();
    if (show && VG!.key !== vgaKey) { vgaKey = VG!.key; (m.getSource('joy-izv') as unknown as { updateImage(o: { url: string; coordinates: [number, number][] }): void }).updateImage({ url: VG!.img!.url, coordinates: VG!.img!.coords }); }
    m.setLayoutProperty('joy-izv', 'visibility', show ? 'visible' : 'none');
  }
  const on = isOn('izovist'), cur = on ? izCur() : null, X = IX;
  const vis = (l: string, v: boolean) => { if (m.getLayer(l)) m.setLayoutProperty(l, 'visibility', v ? 'visible' : 'none'); };
  for (const l of ['joy-iz-t', 'joy-iz-f', 'joy-iz-l', 'joy-iz-p', 'joy-iz-m', 'joy-iz-n']) vis(l, on);
  if (!on || !X) { if (izKey) { izKey = ''; (m.getSource('joy-iz') as GeoJSONSource).setData(fc([]) as never); (m.getSource('joy-izm') as GeoJSONSource).setData(fc([]) as never); } return; }
  const key = `${cur?.key ?? ''}|${S.iz?.route?.length ?? 0}|${izMode()}|${S.iz?.tr}|${WK?.done}`;
  if (key === izKey) return; izKey = key;
  const g = (p: P2) => X.fr.toGeo(p), ring = (poly: P2[]) => [...poly.map(g), g(poly[0])];
  const f: unknown[] = [], mk: unknown[] = [];
  if (izMode() === 'marshrut') {
    for (const poly of izTrailPolys()) if (poly.length > 2) f.push({ type: 'Feature', properties: { k: 'trail' }, geometry: { type: 'Polygon', coordinates: [ring(poly)] } });
    const r = S.iz?.route; if (r && r.length > 1) f.push({ type: 'Feature', properties: { k: 'route' }, geometry: { type: 'LineString', coordinates: r } });
    if (izReady()) { const s = walkSum(WK!.w, IZ_THR); [s.iMax, s.iMin].forEach((i, n) => { if (i >= 0) mk.push(pt(g(WK!.pl.at(WK!.w.d[i])) as LngLat, { n: String(n + 1) })); }); }
  }
  if (cur?.iso.poly.length) f.push({ type: 'Feature', properties: { k: 'poly' }, geometry: { type: 'Polygon', coordinates: [ring(cur.iso.poly)] } });
  if (cur) f.push(pt(g(cur.at) as LngLat, { k: 'obs' }));
  (m.getSource('joy-iz') as GeoJSONSource).setData(fc(f) as never);
  const mkKey = mk.length ? `${WK?.key}` : '';
  if (mkKey !== izMkKey) { izMkKey = mkKey; (m.getSource('joy-izm') as GeoJSONSource).setData(fc(mk) as never); }
}
/* ijro: faqat xarita va kartadagi raqamlar yangilanadi (butun panel qayta chizilmaydi) */
function izStop(): void { izPlaying = false; if (izRaf) cancelAnimationFrame(izRaf); izRaf = 0; const b = document.getElementById('izPlay'); if (b) { b.textContent = tr('Ijro'); b.setAttribute('aria-pressed', 'false'); } }
function izPlay(): void {
  if (!izReady()) return;
  if (izPlaying) { izStop(); return; }
  if (izD >= WK!.pl.L) izD = 0;
  izPlaying = true; izLast = performance.now();
  const b = document.getElementById('izPlay'); if (b) { b.textContent = tr('Pauza'); b.setAttribute('aria-pressed', 'true'); }
  const tick = (t: number) => {
    if (!izPlaying || !WK) return;
    izD = Math.min(WK.pl.L, izD + WK.pl.L / IZ_SEC * izSpeed * Math.min(0.1, (t - izLast) / 1000)); izLast = t;
    izLive();
    if (izD >= WK.pl.L) { izStop(); return; }
    izRaf = requestAnimationFrame(tick);
  };
  izRaf = requestAnimationFrame(tick);
}
function izSeek(d: number): void { if (!izReady()) return; izD = Math.max(0, Math.min(WK!.pl.L, d)); izLive(); }
function izLive(): void {
  if (map) paintIz(map);
  const c = izCur(); if (!c) return;
  const card = document.querySelector('[data-card=izovist]'); if (!card) return;
  const set = (sel: string, v: string) => { const e = card.querySelector(sel); if (e) e.textContent = v; };
  set('.big', c.iso.inside ? tr('bino ichida') : `${fmt(c.iso.area)} m²`);
  set('#izO', `${fmt(c.iso.open * 100, 1)} %`); set('#izC', fmt(c.iso.comp, 2));
  if (WK) { set('#izPos', `${fmt(izD)} / ${fmt(WK.pl.L)} m`); const cu = card.querySelector('#izCur'); if (cu) { const x = String(WK.pl.L ? izD / WK.pl.L * 300 : 0); cu.setAttribute('x1', x); cu.setAttribute('x2', x); } }
}
/** Marshrut grafigi: maydon, m²; kulrang tasma — chegaradan kam; ①② — eng ochiq va eng tor */
function izChart(w: Walk, s: ReturnType<typeof walkSum>): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg', W = 300, H = 64;
  let mx = 0; for (const a of w.area) if (a > mx) mx = a; mx = Math.max(mx, IZ_THR * 1.5);
  const X = (d: number) => (w.L ? d / w.L * W : 0), Y = (a: number) => H - 4 - (a / mx) * (H - 10);
  const pts: string[] = []; for (let i = 0; i < w.d.length; i++) if (!Number.isNaN(w.area[i])) pts.push(`${X(w.d[i]).toFixed(1)},${Y(w.area[i]).toFixed(1)}`);
  const el = (t: string, a: Record<string, string>) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', class: 'joy-izch', id: 'izChart', role: 'img', 'aria-label': tr('Marshrut boʻylab koʻrinadigan maydon grafigi') }) as SVGSVGElement;
  svg.append(el('rect', { x: '0', y: Y(IZ_THR).toFixed(1), width: String(W), height: (H - Y(IZ_THR)).toFixed(1), fill: 'currentColor', 'fill-opacity': '0.06' }));
  if (pts.length > 1) { svg.append(el('polygon', { points: `0,${H} ${pts.join(' ')} ${W},${H}`, fill: IZ_COL, 'fill-opacity': '0.18' })); svg.append(el('polyline', { points: pts.join(' '), fill: 'none', stroke: '#e08600', 'stroke-width': '1.6', 'vector-effect': 'non-scaling-stroke' })); }
  [s.iMax, s.iMin].forEach((i, n) => { if (i < 0) return; const t = el('text', { x: X(w.d[i]).toFixed(1), y: '10', 'font-size': '9', 'text-anchor': 'middle', fill: 'currentColor' }); t.textContent = String(n + 1); svg.append(t); });
  svg.append(el('line', { id: 'izCur', x1: String(X(izD)), x2: String(X(izD)), y1: '0', y2: String(H), stroke: '#e3242b', 'stroke-width': '1.6', 'vector-effect': 'non-scaling-stroke' }));
  svg.addEventListener('click', e => { const r = svg.getBoundingClientRect(); izStop(); izSeek((e.clientX - r.left) / r.width * w.L); });
  return svg;
}
function vgaCard(L: LayerDef, X: NonNullable<typeof IX>): HTMLElement {
  void X;
  const ctl = h('div', { class: 'joy-izctl' }, h('div', { class: 'row' }, h('span', { class: 't-small' }, tr('Koʻrish radiusi')),
    seg(IZ_RS.map(v => ({ id: String(v), label: `${v} m` })), String(izR()), v => { S.iz = { ...S.iz, R: Number(v) }; save(); renderRight(); paint(); }, { class: 'seg sm', 'aria-label': tr('Koʻrish radiusi'), id: 'izR' })));
  const src = h('span', { class: 'src' }, tf('Har ${s} m da 360° koʻrinish maydoni (VGA, Turner, 2001); binolar — OSM, faqat binolar toʻsiq. Bino ichidagi kataklar qoʻshnilaridan toʻldirilgan.', { s: VG?.step ?? '…' }));
  if (!vgaReady()) return card(L, 'OSM', '…', [ctl, kutYoz(tr('Hisoblanmoqda…'), 'izProg'), src]);
  const s = VG!.st!, at = S.iz?.p ? vgaAt(S.iz.p) : NaN;
  return card(L, 'OSM', `${fmt(s.med)} m²`, [
    h('b', { class: 'joy-izh' }, tf('Mediana — ${m} m²; eng ochiq 10 % joy — ${p} m² dan koʻp', { m: fmt(s.med), p: fmt(s.p90) })), h('br'),
    ctl,
    h('div', { class: 'joy-izgr', 'aria-hidden': 'true', style: `background:linear-gradient(90deg,${VGA_COLS.join(',')})` }),
    h('div', { class: 'joy-izgl t-small' }, h('span', {}, '0'), h('span', {}, `${fmt(s.vmax / 2)}`), h('span', {}, `${fmt(s.vmax)}+ m²`)),
    h('ul', { class: 'joy-norm' },
      h('li', {}, h('span', {}, tr('Eng yopiq 10 %')), h('b', {}, `${fmt(s.p10)} m²`), h('em', {}, tr('va undan kam'))),
      h('li', {}, h('span', {}, tr('Mediana')), h('b', {}, `${fmt(s.med)} m²`), h('em', {}, tf('${n} nuqta', { n: fmt(s.n) }))),
      h('li', {}, h('span', {}, tr('Eng ochiq 10 %')), h('b', {}, `${fmt(s.p90)} m²`), h('em', {}, tr('va undan koʻp'))),
      S.iz?.p ? h('li', {}, h('span', {}, tr('Tanlangan nuqta')), h('b', { id: 'izPt' }, Number.isNaN(at) ? tr('bino ichida') : `${fmt(at)} m²`), h('em', {}, '')) : ''),
    h('span', { class: 'joy-hint' }, tr('Xaritada doira ichini bosing — oʻsha nuqtadan koʻrinish chiziladi.')), src]);
}
function izCard(L: LayerDef): HTMLElement {
  const nq = izMode() === 'nuqta', X = izIndex(), cur = izCur(), r = S.iz?.route;
  if (X && izMode() === 'maydon') return vgaCard(L, X);
  const busyIz: Ld<unknown> = axMsg && !axBusy && !axBundle ? { st: 'err', err: axMsg } : { st: 'load' };
  const ctl = h('div', { class: 'joy-izctl' },
    h('div', { class: 'row' }, h('span', { class: 't-small' }, tr('Koʻrish radiusi')),
      seg(IZ_RS.map(v => ({ id: String(v), label: `${v} m` })), String(izR()), v => { S.iz = { ...S.iz, R: Number(v) }; save(); WK = null; izStop(); renderRight(); paint(); }, { class: 'seg sm', 'aria-label': tr('Koʻrish radiusi'), id: 'izR' })),
    nq ? null : h('div', { class: 'row' }, h('span', { class: 't-small' }, tr('Koʻrish burchagi')),
      seg(IZ_FOVS.map(v => ({ id: String(v), label: `${v}°` })), String(izFov()), v => { S.iz = { ...S.iz, fov: Number(v) }; save(); WK = null; izStop(); renderRight(); paint(); }, { class: 'seg sm', 'aria-label': tr('Koʻrish burchagi'), id: 'izF' })));
  const rows = (iso: Iso) => h('ul', { class: 'joy-norm' },
    h('li', {}, h('span', {}, tr('Ochiqlik')), h('b', { id: 'izO' }, `${fmt(iso.open * 100, 1)} %`), h('em', {}, tr('doiraning koʻringan ulushi'))),
    h('li', {}, h('span', {}, tr('Ixchamlik')), h('b', { id: 'izC' }, fmt(iso.comp, 2)), h('em', {}, tr('1 — doira, 0 — tor va uzun'))));
  const src = h('span', { class: 'src' }, tr('Binolar — OSM. Faqat binolar toʻsiq: daraxt, ayvon va past devor hisobga olinmagan; OSM da yoʻq bino koʻrinishni oshirib koʻrsatadi. Usul — izovist (Benedikt, 1979), nur otish, koʻz sathida 2D.'));
  let sub: (string | Node)[] = [], big: string = '—', st: Ld<unknown> | undefined = X ? undefined : busyIz;
  if (X && nq) {
    big = cur ? (cur.iso.inside ? tr('bino ichida') : `${fmt(cur.iso.area)} m²`) : '—';
    sub = [ctl, h('span', { class: 'joy-hint' }, tr('Xaritada doira ichini bosing — kuzatuvchi oʻsha joyga koʻchadi (360°).')), cur && !cur.iso.inside ? rows(cur.iso) : '', src];
  } else if (X) {
    const draw = h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn btn-sm', id: 'izDraw', 'aria-pressed': drawing?.kind === 'iz', onclick: () => startDraw('iz') }, tr(r ? 'Qayta chizish' : 'Marshrutni chizish')),
      r ? h('button', { type: 'button', class: 'btn btn-sm btn-ghost', id: 'izClr', onclick: () => { S.iz = { ...S.iz, route: undefined }; save(); WK = null; izStop(); renderRight(); paint(); } }, tr('Tozalash')) : null);
    if (!r) sub = [ctl, draw, h('span', { class: 'joy-hint' }, tr('Marshrutni chizing: yoʻl nuqtalarini bosing, ikki marta bosish yoki Enter — tugatish.')), src];
    else if (!izReady()) { big = '…'; sub = [ctl, draw, kutYoz(tr('Hisoblanmoqda…'), 'izProg'), src]; }
    else {
      const w = WK!.w, s = walkSum(w, IZ_THR);
      big = cur ? (cur.iso.inside ? tr('bino ichida') : `${fmt(cur.iso.area)} m²`) : '—';
      sub = [
        h('b', { class: 'joy-izh' }, s.low > 0 ? tf('Yoʻlning ${p} foizida koʻrinish ${t} m² dan kam', { p: fmt(s.low * 100), t: fmt(IZ_THR) }) : tf('Butun yoʻlda koʻrinish ${t} m² dan koʻp', { t: fmt(IZ_THR) })), h('br'),
        ctl, draw,
        h('div', { class: 'joy-izplay' },
          h('button', { type: 'button', class: 'btn btn-sm btn-primary', id: 'izPlay', 'aria-pressed': izPlaying, onclick: () => izPlay() }, tr(izPlaying ? 'Pauza' : 'Ijro')),
          h('button', { type: 'button', class: 'btn btn-sm btn-ghost', id: 'izBack', 'aria-label': tr('Boshidan'), onclick: () => { izStop(); izSeek(0); } }, '⏮'),
          seg([0.5, 1, 2].map(v => ({ id: String(v), label: `${String(v).replace('.', ',')}×` })), String(izSpeed), v => { izSpeed = Number(v); renderRight(); }, { class: 'seg sm', 'aria-label': tr('Tezlik') }),
          h('span', { class: 'mono t-small', id: 'izPos' }, `${fmt(izD)} / ${fmt(w.L)} m`)),
        (() => { const c = coinLabel(tr('Video'), 'joy.video'); return h('button', { type: 'button', class: 'btn btn-sm', id: 'izVidBtn', title: c.title, onclick: () => izVideoDialog() }, c.text); })(),
        izChart(w, s),
        h('ul', { class: 'joy-norm' },
          h('li', {}, h('span', {}, tr('Oʻrtacha, butun yoʻl')), h('b', {}, `${fmt(s.mean)} m²`), h('em', {}, '')),
          s.iMax >= 0 ? h('li', { class: 'ok' }, h('span', {}, `1 · ${tr('Eng ochiq')}`), h('b', {}, `${fmt(w.area[s.iMax])} m²`), h('em', {}, `${fmt(w.d[s.iMax])} m`)) : '',
          s.iMin >= 0 ? h('li', { class: 'warn' }, h('span', {}, `2 · ${tr('Eng tor')}`), h('b', {}, `${fmt(w.area[s.iMin])} m²`), h('em', {}, `${fmt(w.d[s.iMin])} m`)) : ''),
        cur && !cur.iso.inside ? rows(cur.iso) : '',
        h('label', { class: 'joy-iztr t-small' }, swc({ on: S.iz?.tr !== false, label: tr('Oʻtilgan yoʻl izi'), onchange: v => { S.iz = { ...S.iz, tr: v }; save(); izKey = ''; paint(); } }), ' ', tr('Oʻtilgan yoʻl izi')),
        src];
    }
  }
  return card(L, 'OSM', big, sub, null, st);
}
/* ---------- video eksport (13.11, kanvas K4): format, davomiylik, sarlavha → darvoza (bepul 720p belgili / toza 1080p — joy.video) → yozuv ---------- */
const IZV = (() => { try { return JSON.parse(localStorage.getItem('joy-izv') || 'null') as Partial<{ fmt: VidFmt; sec: number; chart: boolean; num: boolean; trail: boolean; marks: boolean }> | null; } catch { return null; } })() ?? {};
let izvBusy = false;
function izVideoDialog(): void {
  if (!izReady() || izvBusy) return;
  izStop();
  document.getElementById('izVid')?.remove();
  const st = { fmt: IZV.fmt ?? '9:16' as VidFmt, sec: IZV.sec ?? 20, chart: IZV.chart ?? true, num: IZV.num ?? true, trail: IZV.trail ?? S.iz?.tr !== false, marks: IZV.marks ?? true };
  const place = D.addr.v ?? `${S.c[1].toFixed(4)}, ${S.c[0].toFixed(4)}`;
  const tIn = h('input', { class: 'input', type: 'text', id: 'izvT', value: tr('Yoʻlovchi nimani koʻradi'), 'aria-label': tr('Sarlavha') }) as HTMLInputElement;
  const sIn = h('input', { class: 'input', type: 'text', id: 'izvS', value: `${place} · ${fmt(WK!.pl.L)} m`, 'aria-label': tr('Izoh') }) as HTMLInputElement;
  const close = () => { wrap.remove(); removeEventListener('keydown', onKey, true); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !izvBusy) { e.stopPropagation(); close(); } };
  const segRow = (label: string, el: HTMLElement) => h('div', { class: 'row' }, h('span', { class: 't-small' }, label), el);
  const chk = (k: 'chart' | 'num' | 'trail' | 'marks', label: string) => h('label', { class: 'joy-izchk t-small' }, (() => { const i = h('input', { type: 'checkbox', checked: st[k] }) as HTMLInputElement; i.addEventListener('change', () => { st[k] = i.checked; }); return i; })(), ' ', label);
  const msg = h('div', { class: 'kd-msg', role: 'status', id: 'izvMsg', hidden: true });
  const go = h('button', { class: 'btn btn-primary', type: 'button', id: 'izvGo', onclick: () => void run() }, tr('Yuklab olish'));
  const box = h('div', { class: 'kd-box joy-izv' },
    h('h2', { id: 'izVidT' }, tr('Videoni yuklab olish')),
    h('p', { class: 'kd-lead' }, tr('Marshrut boʻylab koʻrinish — xarita, raqam va grafik bilan. Bepul — 720p, belgi bilan; toza — 1080p, belgisiz.')),
    segRow(tr('Format'), seg(([['9:16', '9:16 Reels'], ['16:9', '16:9'], ['1:1', '1:1']] as const).map(([id, l]) => ({ id, label: l })), st.fmt, v => { st.fmt = v; box.querySelectorAll('[data-g=fmt] button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent?.startsWith(v)))); }, { class: 'seg sm', 'data-g': 'fmt', 'aria-label': tr('Format') })),
    segRow(tr('Davomiylik'), seg([10, 20, 30].map(v => ({ id: String(v), label: `${v} s` })), String(st.sec), v => { st.sec = Number(v); box.querySelectorAll('[data-g=sec] button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === `${v} s`))); }, { class: 'seg sm', 'data-g': 'sec', 'aria-label': tr('Davomiylik') })),
    h('label', { class: 't-small' }, tr('Sarlavha')), tIn,
    h('label', { class: 't-small' }, tr('Izoh')), sIn,
    h('div', { class: 'joy-izchks' }, chk('num', tr('Joriy raqam')), chk('chart', tr('Grafik')), chk('trail', tr('Oʻtilgan yoʻl izi')), chk('marks', tr('Eng ochiq va eng tor'))),
    msg,
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost', type: 'button', id: 'izvX', onclick: () => { if (ac) ac.abort(); else close(); } }, tr('Bekor qilish')), go));
  const wrap = h('div', { class: 'kd', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'izVidT', id: 'izVid' }, box);
  document.body.append(wrap); addEventListener('keydown', onKey, true);
  let ac: AbortController | null = null;
  async function run(): Promise<void> {
    const X = izIndex(), wk = WK, r = S.iz?.route; if (!X || !wk || !r) return;
    try { localStorage.setItem('joy-izv', JSON.stringify({ fmt: st.fmt, sec: st.sec, chart: st.chart, num: st.num, trail: st.trail, marks: st.marks })); } catch { /* */ }
    const name = `korinish-${S.c[1].toFixed(4)}-${S.c[0].toFixed(4)}-${st.fmt.replace(':', 'x')}`;
    const mode = await exportGate({ name: `${name}.mp4`, item: 'joy.video', sample: `${wk.key}|${st.fmt}|${st.sec}|${tIn.value}|${sIn.value}` });
    if (!mode) return;
    izvBusy = true; go.disabled = true; ac = new AbortController(); msg.hidden = false; msg.textContent = tr('Video yozilmoqda — vkladkani yopmang…');
    try {
      const sc: VidScene = { ix: X.ix, rings: X.ix.rings, pl: wk.pl, route: r.map(p => X.fr.toLocal(p) as P2), w: wk.w, opt: izOpt(), clip: S.r,
        t: { area: tr('koʻrinadigan maydon'), dist: tr('Yoʻl'), open: tr('Eng ochiq'), tight: tr('Eng tor'), src: '© OpenStreetMap · Archemistry Lab', inside: tr('bino ichida') }, fmtN: fmt };
      const { blob, ext } = await recordVideo(sc, { fmt: st.fmt, sec: st.sec, title: tIn.value.trim(), sub: sIn.value.trim(), chart: st.chart, num: st.num, trail: st.trail, marks: st.marks, clean: mode === 'clean' },
        f => { msg.textContent = tf('Video yozilmoqda — ${p} % (vkladkani yopmang)', { p: Math.round(f * 100) }); }, ac.signal);
      const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = `${name}.${ext}`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 8000);
      msg.textContent = tf('Tayyor: ${n}', { n: `${name}.${ext}` });
      setTimeout(close, 1200);
    } catch (e) { msg.textContent = (e as Error).name === 'AbortError' ? tr('Bekor qilindi') : `${tr('Video yozilmadi')}: ${(e as Error).message}`; }
    izvBusy = false; go.disabled = false; ac = null;
  }
}
/* ---------- quyosh va soya (binolar — kontekst toʻplamidan, aksonometriya bilan umumiy) ---------- */
/** Sukut kun — mahalliy yoz: shimolda 22 iyun, janubiy yarimsharda 22 dekabr */
const sdIdx = () => S.sd ?? (placeOf(S.c[0], S.c[1]).south ? 2 : 1);
const sunDay = () => SUN_DAYS_MAP[sdIdx()] ?? SUN_DAYS_MAP[1];
const sunHour = () => S.sh ?? 10;
type SunM = { key: string; prisms: Prism[]; pts: XY[]; idx: number[]; n: number; step: number; hours?: Float32Array };
let SM: SunM | null = null, sunBusy = false, sunW: Worker | null = null;
function sunPrisms(): Prism[] {
  const b = axBundle?.b; if (!b) return [];
  const fr = geoFrame(S.c), lim = S.r + 350, out: Prism[] = [];
  for (const bd of b.osm.buildings) { const r = bd.rings[0]; if (!r || r.length < 3) continue; const ring = r.map(p => fr.toLocal(p)); if (Math.hypot(ring[0][0], ring[0][1]) > lim) continue; out.push({ ring, top: bd.h }); }
  return out;
}
function computeSun(): void {
  if (!isOn('quyosh') || !axBundle || sunBusy) return;
  const [m, d] = sunDay(), key = `${axBundle.key}|${S.r}|${m}-${d}`;
  if (SM?.key === key && SM.hours) return;
  if (SM?.key !== key) { const prisms = sunPrisms(), step = Math.max(6, S.r / 45); SM = { key, prisms, step, ...sunPoints(prisms, S.r, step) }; }
  const sm = SM, steps = daySteps(2026, m, d, S.c[1], S.c[0], 20), z = sm.pts.map(() => 0);
  sunBusy = true;
  const done = (hrs: Float32Array) => { sunBusy = false; if (SM !== sm) { computeSun(); return; } sm.hours = hrs; renderRight(); paint(); };
  try {
    sunW ??= new Worker(new URL('../workers/sun.worker.ts', import.meta.url), { type: 'module' });
    sunW.onmessage = e => done(e.data.hours as Float32Array);
    sunW.onerror = () => { sunW = null; setTimeout(() => done(insolation(sm.pts, z, sm.prisms, steps)), 10); };
    sunW.postMessage({ id: 1, pts: sm.pts, z, prisms: sm.prisms, steps });
  } catch { setTimeout(() => done(insolation(sm.pts, z, sm.prisms, steps)), 10); }
}
/** Binolar va relyef toʻplami (OSM) — aksonometriya va quyosh qatlami uchun bitta */
/** 20.11: Master reja loyihasi binolari tahlilda (shamol, quyosh, koʻrinish, oqim) — uchastka ichidagi OSM binolari oʻrniga (project.ts) */
let PROJ: ProjBuildings | null = null;
const projOn = () => { try { return localStorage.getItem(scoped('joy-proj')) !== '0'; } catch { return true; } };
const projUse = () => (PROJ && projOn() ? PROJ : null);
async function loadProjB(): Promise<void> {
  const p = ctxProject(); if (!p) return;
  const d = await (await import('../storage/db')).getProject(p).catch(() => null); if (!d?.buildings.length) return;
  PROJ = projBuildings(d);
  if (axBundle) { axBundle = null; void needCtx(); }
  renderLeft();
}
function setProjOn(v: boolean): void {
  try { localStorage.setItem(scoped('joy-proj'), v ? '1' : '0'); } catch { /* xotira yopiq */ }
  if (axBundle) { axBundle = null; void needCtx(); }
  renderLeft();
}
async function needCtx(): Promise<void> {
  const R = S.r + 100, PU = projUse(), key = `${S.c.join()}|${R}${PU ? `|p${PU.blds.length}` : ''}`;
  if (axBundle?.key === key || axBusy) return;
  axBusy = true; axMsg = tr('Binolar va relyef yuklanmoqda (OSM)…'); if (mode === 'axo') renderAxo();
  const my = seq;
  try { const b = await ctx.load(S.c, R, (m, f) => { axMsg = `${tr(m)} ${Math.round(f * 100)} %`; if (mode === 'axo') renderAxoMsg(); }); if (my === seq) axBundle = { key, b: withProject(b, PU) }; axMsg = ''; }
  catch (e) { axMsg = `${tr('Kontekst yuklanmadi')}: ${(e as Error).message}`; }
  axBusy = false;
  if (my !== seq) { void needCtx(); return; }
  computeSun(); computeNet(); renderRight(); paint();
  if (mode === 'axo') { axBuild(); renderAxo(); }
}
let climate: Climate | null = null;
let seq = 0;

/* ---------------- qobiq ---------------- */
const ICON = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
  ruler: '<path d="M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2"/>',
  area: '<path d="M4 7l6-3 10 4-2 11-12 1z"/>',
  /** maydonni oʻlchash — uchastka belgisidan farqli (14.11: egasi ikkalasini adashtirdi) */
  areaM: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path d="M9 15l6-6"/>',
  cut: '<path d="M3 12h18M7 8v8M17 8v8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
};
const OLD = [['GIS tahlil', '../gis.html'], ['Shamol tahlili', '../shamol.html'], ['Joylashtirish', '../posadka.html'], ['Hudud bahosi va AI', '../ai.html']];

const root = document.getElementById('joy')!;
const mapEl = h('div', { class: 'joy-map', id: 'joyMap' });
const header = h('header', { class: 'eko glass' });
// 4-bosqich: xizmatning jonli fon naqshi va sarlavha ostidagi yonuvchi chiziq
svcGlow(header);   // xarita butun ekranda — naqsh xarita ostida koʻrinmaydi, faqat chiziq
const left = h('aside', { class: 'joy-lp panel', id: 'joyLeft', 'aria-label': tr('Qatlamlar') });
const right = h('aside', { class: 'joy-rp', id: 'joyRight', 'aria-label': tr('Joy pasporti') });
const ask = h('div', { class: 'joy-ask glass', id: 'joyAsk' });
const baseSw = h('div', { class: 'joy-base glass', id: 'joyBase' });
const legend = h('div', { class: 'joy-legend glass', id: 'joyLegend', hidden: true });
const modeSw = h('div', { class: 'joy-mode glass', id: 'joyMode' });
const axoEl = h('div', { class: 'joy-axo', id: 'joyAxoView', hidden: true });
const axL = h('aside', { class: 'joy-axl panel', id: 'joyAxL' }), axN = h('aside', { class: 'joy-notes glass', id: 'joyNotes' }), axT = h('div', { class: 'joy-time glass', id: 'joyTime' });
const strip = h('section', { class: 'joy-strip glass', id: 'joyStrip', hidden: true, 'aria-label': tr('Koʻcha boʻylab') });
/** 6B2 (28.10): joy pasporti va hisobot — pastda, oʻrtada; oʻlchov asboblari — pastda, chapda */
const pass = h('section', { class: 'joy-card head joy-pass', id: 'joyPass', 'aria-label': tr('Joy pasporti') });
const tools = h('div', { class: 'joy-mtools', id: 'joyTools' });
root.replaceChildren(mapEl, axoEl, header, left, right, ask, legend, strip, tools, pass, axL, axN, axT);   // modeSw — sarlavha ichida (renderHeader)   // 14.11: xarita uslubi — doim pastki chap asboblar ustida (baseSw tools ichida)
const isK = () => S.an === 'kocha';
/** Tahlil turi: Hudud · Koʻcha (chap panel tepasida) */
function anSwitch(): HTMLElement {
  return h('div', { class: 'seg joy-an', id: 'joyAn', role: 'group', 'aria-label': tr('Tahlil turi') },
    ...([['hudud', 'Hudud tahlili'], ['kocha', 'Koʻcha tahlili']] as const).map(([k, n]) => h('button', { type: 'button', 'data-an': k, 'aria-pressed': (S.an ?? 'hudud') === k, onclick: () => setAn(k) }, tr(n))));
}
function setAn(k: 'hudud' | 'kocha'): void {
  S.an = k; save(); if (k === 'kocha' && mode === 'axo') setMode('map');
  if (drawing) { drawing = null; measure = ''; }
  renderAll(); paint(); if (k === 'kocha') streetEnter(); else frame(600);
}

const ic = (d: string, cls = 'ic') => { const s = svgIcon(d); s.classList.add(cls); return s; };
/* ---------------- Maslahatchi (agent, 13.11): faqat oʻqiydi — ekrandagi pasport kartalari, xizmatlar va narx kataklari ---------------- */
const AGENT_QUICK: Quick[] = [
  { id: 'pass', label: 'Hudud pasporti', scenario: 'joy.passport', prompt: 'Shu hudud uchun qisqa pasport matnini tuzing: yoqilgan qatlamlardagi asosiy raqamlar, kuchli va zaif tomonlar, meʼyorlar bilan solishtirish.' },
  { id: 'svc', label: 'Xizmatlar yetadimi?', scenario: 'joy.ask', prompt: 'Maktab, bogʻcha, poliklinika va bekat meʼyoriy radiusda bormi? Har biri uchun masofa va manba.' },
  { id: 'risk', label: 'Asosiy xavflar', scenario: 'joy.ask', prompt: 'Bu hududning eng muhim 3 ta muammosi nima (issiqlik, yashillik, nishablik, shovqin va boshqalar)? Raqamlar bilan.' },
  { id: 'style', label: 'Namuna uslubida', scenario: 'joy.style', fill: true, hint: 'Namuna xarita rasmini qoʻshing (qisqich tugmasi yoki Ctrl+V) va yuboring', prompt: 'Xaritani shu rasm uslubida bezang.' },
  { id: 'narx', label: 'Narxlar', scenario: 'joy.ask', prompt: 'Bu katakdagi uy narxi shahar medianasiga nisbatan qanday? Eʼlonlar soni va sana bilan.' },
];
let agent: AgentPanel | null = null, agentBtnEl: HTMLButtonElement | null = null;
function joyHost(): JoyHost {
  return {
    center: () => S.c, radius: () => S.r, address: () => (D.addr.st === 'ok' ? D.addr.v ?? null : null),
    layers: () => LAYERS.filter(l => isOn(l.id)).map(l => ({ id: l.id, name: tr(l.name) })),
    cards: () => collectCards(),
    services: () => {
      if (!isOn('xizmat')) return null;
      const p = D.poi.v; if (D.poi.st !== 'ok' || !p || p.pErr) return 'load';
      const cnt = countPoi(p.pois, S.c, S.r, SVC_KINDS), rows = svcRows(p.pois, S.added ?? [], S.c, SVC_KINDS, k => svcDef(k).r);
      return rows.map(x => ({ kind: x.kind, count_in_radius: cnt.find(c => c.kind === x.kind)?.n ?? 0, nearest_osm_m: x.osm, nearest_added_m: x.own, norm_radius_m: x.r, status: x.st }));
    },
    narx: () => {
      if (!isOn('narx')) return null;
      const d = D.narx.v; if (D.narx.st !== 'ok' || !d) return 'load';
      const k = katOf(V('narx').st); if (!hasKat(d, k)) return 'nodata';
      const a = narxAt(d, k, S.c), city = d.shahar?.[k];
      return { category: k, date: d.sana, in_city: a.inCity, listings: a.n, median: a.median ?? null, p25: a.p25 ?? null, p75: a.p75 ?? null, rank_pct: a.rank ?? null,
        city_median: city ? city[1] : null, city_listings: city ? city[0] : null, unit: isIjara(k) ? 'USD/m² per month' : 'USD/m²', cell_m: narxSize(k) };
    },
    clause: (doc, c) => agentApi.clause(doc, c),
    setMapStyle: (p) => {
      const b = basePrefs(), prev = { palette: b.pal, labels: b.labels, ...b.custom }, prevS = S.base;
      const custom = { ...(p.palette && p.palette !== b.pal ? {} : b.custom), ...Object.fromEntries((['bg', 'bld', 'bl', 'road', 'park', 'water', 'label'] as const).filter(k => p[k]).map(k => [k, p[k]!])) };
      setBasePrefs({ ...(p.palette ? { pal: p.palette } : {}), ...(p.labels != null ? { labels: p.labels } : {}), custom });
      S.base = 'stil'; save(); renderBase(); restyle();
      styleUndo(() => { setBasePrefs({ pal: b.pal, labels: b.labels, custom: b.custom }); S.base = prevS; save(); renderBase(); restyle(); });
      return { applied: p, previous: prev };
    },
  };
}
/** «Xarita uslubi oʻzgardi · Bekor qilish» — 20 s koʻrinadi */
function styleUndo(undo: () => void): void {
  document.getElementById('agUndo')?.remove();
  const el = h('div', { class: 'ag-undo', id: 'agUndo', role: 'status' }, tr('Maslahatchi xarita uslubini oʻzgartirdi'),
    h('button', { type: 'button', class: 'btn btn-sm', id: 'agUndoBtn', onclick: () => { undo(); el.remove(); } }, tr('Bekor qilish')));
  document.body.append(el);
  setTimeout(() => el.remove(), 20_000);
}
function agentPanel(): AgentPanel {
  if (!agent) {
    agent = new AgentPanel({
      svc: 'joy', quick: AGENT_QUICK, tools: () => joyTools(joyHost()), placeholder: 'Hudud haqida savol bering…', images: true,
      project: () => null, areaHa: () => Math.round(Math.PI * S.r * S.r / 1e4 * 10) / 10,
      onClose: () => agentBtnEl?.setAttribute('aria-pressed', 'false'),
    });
    document.body.append(agent.el);
  }
  return agent;
}
function agentToggle(open?: boolean): void {
  const p = agentPanel(), want = open ?? !p.isOpen;
  if (want) { p.open(); markAgentSeen(); agentBtnEl?.querySelector('.ag-dot')?.remove(); } else p.close();
  agentBtnEl?.setAttribute('aria-pressed', String(want));
}
function agentBtn(): HTMLButtonElement {
  if (agentBtnEl) return agentBtnEl;
  // sarlavhada joy kam (Xarita/Aksonometriya almashtirgichi) — faqat belgi, nomi title va aria-label da
  const b = agentBtnEl = h('button', { class: 'btn btn-sm btn-ghost icon-btn agbtn', id: 'agentBtn', type: 'button', hidden: true, 'aria-pressed': 'false', 'aria-label': tr('Maslahatchi'), title: tr('Maslahatchi — hudud boʻyicha savol bering'), onclick: () => agentToggle() },
    svgIcon('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/>'), agentSeen() ? '' : h('span', { class: 'ag-dot', 'aria-label': tr('yangi') })) as HTMLButtonElement;
  void agentConfig().then(c => {
    if (!c?.enabled || !c.services.includes('joy')) return;
    b.hidden = false;
    agentIntro(b, () => agentToggle(true));
  });
  return b;
}
/** 24.11: xizmatlar roʻyxati sarlavhaga sigʻmasa — joriydan boshqalari faqat rangli nuqta (nomi — title); oʻlchab tanlanadi */
function fitHeader(): void { header.classList.remove('svc-tor'); if (header.scrollWidth > header.clientWidth + 1) header.classList.add('svc-tor'); }
addEventListener('resize', fitHeader);
function renderHeader(): void {
  requestAnimationFrame(fitHeader);
  header.replaceChildren(
    mrBackBtn('joyshunos'),
    h('a', { class: 'brand', href: '../index.html', title: tr('Bosh sahifa'), 'aria-label': 'Archemistry Lab' }, logoSvg(20)),
    h('span', { class: 'vr' }),
    xizmatlarNav('joy'),
    h('span', { class: 'sp' }),
    modeSw,   // 24.11: Xarita / Aksonometriya — sarlavha ichida (avval ustiga absolute qoʻyilgan va xizmatlar roʻyxatini yopardi)
    sahnaBtn(),   // 18.11 (T1): sahna rejimi — P / Esc
    agentBtn(),
    // 08.12 (egasi: bitta Sozlamalar): til, tema, qadash va hisob — bitta tugma (ui/settings.ts)
    userMenu('joy', { onLang: l => setLang(l), items: () => [h('div', { class: 'um-quick um-pin' }, h('span', {}, tr('Yuqori panel')), h('label', { class: 'um-pinl' }, topPinBtn('btn btn-sm btn-ghost icon-btn'), h('span', {}, tr('Yuqori panelni qadab qoʻyish'))))] }),
  );
}

/* ---------------- chap panel: qidiruv va qatlamlar ---------------- */
let found: Place[] = [], searching = false, qText = '';
function sw(on: boolean, label: string, f: () => void): HTMLButtonElement {
  return h('button', { type: 'button', class: `switch${on ? ' on' : ''}`, role: 'switch', 'aria-checked': on, 'aria-label': label, onclick: f }, h('i'));
}
/** Hudud joyi: mamlakat, vaqt mintaqasi va qaysi meʼyorlar qoʻllanishi — koordinatadan avtomatik */
/** Joy qaysi nuqtadan: hudud rejimida — tanlangan nuqta; koʻcha rejimida — chizilgan koʻcha, boʻlmasa xarita markazi */
function placeAt(): LngLat {
  if (isK()) { const a = streetCenter(); if (a) return a; const c = map?.getCenter(); if (c) return [c.lng, c.lat]; }
  return S.c;
}
let placeShown = '';
function placeChip(): HTMLElement {
  const at = placeAt(), p = placeOf(at[0], at[1]); placeShown = p.tz;
  return h('div', { class: 'joy-place', id: 'joyPlace', title: tr('Hudud koordinatasidan avtomatik aniqlanadi: quyosh va soya shu vaqt mintaqasida, fasllar — yarimsharga qarab') },
    h('span', { class: 'pl' }, placeLabel(p, getLang())),
    h('span', { class: `nb ${p.norms === 'UZ' ? 'uz' : 'intl'}` }, tr(p.norms === 'UZ' ? 'Meʼyorlar: Oʻzbekiston (ShNQ)' : 'Meʼyorlar: xalqaro andozalar — mahalliy meʼyor ulanmagan')));
}
/** Chap panel (6B): toifa relsi + bitta ochiq boʻlim. Barcha qatlamlar DOMda qoladi, boshqa toifalar yashirin. */
type Fly = Group | 'joy';
let fly: Fly = (() => {
  try { const v = localStorage.getItem('joy-fly'); if (v === 'joy' || GROUPS.some(g => g[0] === v)) return v as Fly; } catch { /* */ }
  const a = actId(); return a ? LAYERS.find(l => l.id === a)!.g : 'yer';
})();
function setFly(f: Fly): void { fly = f; try { localStorage.setItem('joy-fly', f); } catch { /* */ } renderLeft(); }
function renderLeft(): void {
  renderTools();
  if (isK()) { left.classList.remove('rail'); left.replaceChildren(anSwitch(), placeChip(), ...streetLeft()); return; }
  renderLeftH();
}
function renderTools(): void {
  const tb = (id: string | null, icon: string, name: string, on: () => void, pressed?: boolean, disabled?: boolean) =>
    h('button', { type: 'button', class: 'btn btn-ghost icon-btn', id, title: name, 'aria-label': name, 'aria-pressed': pressed ?? null, disabled: !!disabled, onclick: on }, ic(icon));
  const zoom = [tb('tZin', ICON.plus, tr('Kattalashtirish'), () => map?.zoomIn()), tb('tZout', ICON.minus, tr('Kichraytirish'), () => map?.zoomOut())];
  if (isK()) { tools.replaceChildren(baseSw, h('div', { class: 'tb glass' }, ...zoom)); return; }   // koʻcha rejimida — faqat masshtab
  tools.replaceChildren(...[
    measure ? h('div', { class: 'note', id: 'joyMeasure' }, measure) : null,
    baseSw,
    h('div', { class: 'tb glass' },
      tb('tRuler', ICON.ruler, tr('Masofani oʻlchash: nuqtalarni bosing, ikki marta bosish yoki Enter — tugatish'), () => startDraw('ruler'), drawing?.kind === 'ruler'),
      tb('tArea', ICON.areaM, tr('Maydonni oʻlchash: burchaklarni bosing, ikki marta bosish yoki Enter — tugatish'), () => startDraw('area'), drawing?.kind === 'area'),
      h('span', { class: 'vr' }), ...zoom),
  ].filter((x): x is NonNullable<typeof x> => !!x));
}
function renderLeftH(): void {
  left.classList.add('rail');
  const q = h('input', { class: 'input', type: 'search', id: 'joyQ', placeholder: tr('Manzil yoki koordinata'), value: qText, 'aria-label': tr('Manzil qidirish') }) as HTMLInputElement;
  q.addEventListener('input', () => { qText = q.value; });
  q.addEventListener('keydown', e => { if (e.key === 'Enter') void search(q.value); if (e.key === 'Escape') { found = []; renderLeft(); } });
  const res = found.length ? h('div', { class: 'joy-res', role: 'listbox' }, ...found.map(p => h('button', { type: 'button', role: 'option', onclick: () => { found = []; qText = p.name; pick(p.at, true); } }, h('b', {}, p.name), h('span', {}, p.detail)))) : null;
  const railBtn = (k: Fly, name: string, mark: Node, cnt: string) => h('button', { type: 'button', class: 'jr', 'data-g': k, 'aria-pressed': fly === k, title: tr(name), onclick: () => setFly(k) }, mark, h('b', {}, tr(name)), cnt ? h('span', { class: 'n' }, cnt) : null);
  const rail = h('nav', { class: 'joy-rail', 'aria-label': tr('Qatlamlar') },
    ...GROUPS.map(([g, gn]) => { const ls = LAYERS.filter(l => l.g === g && here(l)); return railBtn(g, gn, ic(GROUP_IC[g]), `${ls.filter(l => isOn(l.id)).length}/${ls.length}`); }),
    h('span', { class: 'sep' }),
    railBtn('joy', 'Uchastka', ic(ICON.area), S.site ? '✓' : ''));
  const fl = h('div', { class: 'joy-fly' }, ...[
    anSwitch(), placeChip(),
    h('div', { class: 'joy-search' }, ic(ICON.search), q, searching ? h('span', { class: 't-small' }, '…') : null),
    res,
    fly !== 'joy' ? (() => { const ids = allIds(), n = ids.filter(isOn).length, all = n === ids.length;
      return h('div', { class: 'joy-all', id: 'joyAll', title: tr('Shu nuqtada ishlaydigan barcha qatlamlar birdan yoqiladi; natijalar oʻngdagi yorliqlarda va albomda') },
        h('span', { class: 'nm' }, tr('Barcha qatlamlar')), h('span', { class: 'n' }, `${n}/${ids.length}`), sw(all, tr('Barcha qatlamlar'), () => setAll(!all))); })() : null,
    h('div', { class: 'joy-groups' }, ...GROUPS.map(([g, gn]) => h('section', { class: 'joy-g', 'data-g': g, hidden: fly !== g },
      h('div', { class: 'joy-gl' }, h('i', { style: `background:${GROUP_COL[g]}` }), tr(gn)),
      ...LAYERS.filter(l => l.g === g).map(l => h('div', { class: `joy-l${here(l) ? '' : ' soon'}${isOn(l.id) ? ' on' : ''}${actId() === l.id ? ' act' : ''}`, 'data-layer': l.id, style: `--lc:${l.color}` },
        h('button', { type: 'button', class: 'lt', disabled: !here(l), 'aria-label': tf('${n} — faol qatlam', { n: tr(l.name) }), 'aria-pressed': actId() === l.id, onclick: () => setAct(l.id) }, layerIcon(l.id)),
        h('span', { class: 'nm', title: `${tr(l.name)} · ${tr(l.src)}${l.beta ? ' · beta' : ''}`, onclick: here(l) ? () => setAct(l.id) : undefined }, tr(l.name)),   // 14.11: manba — kartochkada va izohda; qatorda faqat nom (noutbukda kesilmasin)
        here(l) ? sw(isOn(l.id), tr(l.name), () => toggle(l.id)) : l.ready ? h('em', { class: 'soon', title: tr('Bu qatlam maʼlumoti hozircha faqat Toshkent shahri uchun bor') }, tr('Faqat Toshkent')) : h('em', { class: 'soon', title: tr('Manba ulanmoqda — keyingi bosqichda') }, tr('Tez orada')),
      )),
    ))),
    fly !== 'joy' && S.on.length > 1 ? h('div', { class: 't-small joy-fhint' }, solo() ? tr('Koʻp qatlam yoqilgan — xaritada faqat faol qatlam. Belgini bosib almashtiring.') : tr('Faol qatlam rangda, qolganlari xira. Belgini bosib almashtiring.')) : null,
    h('div', { class: 'joy-site', hidden: fly !== 'joy' },
      h('div', { class: 'glabel' }, tr('Uchastka (loyiha hududi)')),
      S.site ? h('div', { class: 't-small' }, tf('${a} ga · perimetr ${p} m — xaritada va aksonometriyaning har qatlamida', { a: fmt(ringArea(S.site) / 10000, 2), p: fmt(ringPerim(S.site)) })) : h('div', { class: 't-small' }, tr('Chizilmagan. Chizing yoki 1-qadamdagi hududni oling.')),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn btn-sm', id: 'tSite', 'aria-pressed': drawing?.kind === 'site', onclick: () => startDraw('site') }, tr(S.site ? 'Qayta chizish' : 'Chizish')),
        kpsSite() ? h('button', { type: 'button', class: 'btn btn-sm', id: 'tSiteK', title: tr('Joyshunos va Master rejaning «Joy va uchastka» qadamida belgilangan hudud'), onclick: () => { const r = kpsSite(); if (r) setSite(r, false); } }, tr('Master rejadan')) : null,
        S.site ? h('button', { type: 'button', class: 'btn btn-sm btn-ghost', id: 'tSiteX', onclick: () => setSite(null, false) }, tr('Tozalash')) : null),
      // 05.12 (sinov 11): Joyshunos uchastkasi → Master reja (loyiha ichida)
      S.site && ctxProject() ? h('button', { type: 'button', class: 'btn btn-sm', id: 'tSiteMr', title: tr('Master reja shu loyihani ochganda uchastka chegarasi sifatida qoʻllanadi'),
        onclick: () => { const p = ctxProject(); if (p && S.site && queueSite(p, S.site)) { toast(tr('Master rejaga yuborildi — loyiha ochilganda qoʻllanadi')); otishShu('mr', projectHref(p)); } } }, tr('Master rejaga')) : null),
      PROJ ? h('label', { class: 'row t-small', id: 'tProjB', title: tr('Uchastka ichidagi mavjud (OSM) binolar oʻrniga Master reja loyihasi binolari — shamol, quyosh, koʻrinish va odamlar oqimi shular bilan hisoblanadi') },
        h('input', { type: 'checkbox', checked: projOn(), onchange: (e: Event) => setProjOn((e.target as HTMLInputElement).checked) }),
        tf('Loyiha binolari tahlilda (${n} ta)', { n: PROJ.blds.length })) : null,
    /* avvalgi sahifalar hozircha faqat egasiga (js/sinov.js) */
    isOwner() && fly === 'joy' ? h('details', { class: 'joy-old' },
      h('summary', {}, tr('Toʻliq asboblar (avvalgi koʻrinish)'), ic(ICON.chev)),
      h('div', {}, ...OLD.map(([n, u]) => h('a', { href: u }, tr(n), ic(ICON.ext))))) : null,
  ].filter((x): x is NonNullable<typeof x> => !!x));
  left.replaceChildren(rail, fl);
}
async function search(q: string): Promise<void> {
  if (!q.trim()) return;
  searching = true; renderLeft();
  try { found = await geocode(q, S.c); if (!found.length) found = [{ name: tr('Hech narsa topilmadi'), detail: '', at: S.c }]; }
  catch (e) { found = [{ name: tr('Qidiruv ishlamadi'), detail: (e as Error).message, at: S.c }]; }
  searching = false; renderLeft();
  (document.getElementById('joyQ') as HTMLInputElement | null)?.focus();
}
function setAct(id: LayerId): void {
  if (!isOn(id)) { toggle(id); return; }
  S.act = id; save(); renderLeft(); renderRight(); paint();
}
function toggle(id: LayerId): void {
  if (isOn(id)) { S.on = S.on.filter(x => x !== id); if (S.act === id) S.act = undefined; } else { S.on = [...S.on, id]; S.act = id; }
  save();
  renderLeft(); renderRight(); paint();
  if (isOn(id)) ensure();
  // uy narxlari — shahar manzarasi: katak 1–1,5 km, yaqin masshtabda bitta katak butun ekranni egallaydi
  if (id === 'narx' && isOn(id) && map && map.getZoom() > 12.3) map.easeTo({ zoom: 12, duration: 600 });
  computeNet();
}
/** Barcha qatlamlarni yoqish / oʻchirish. Yoqilganda faol qatlam oʻzgarmaydi (boʻlmasa — roʻyxatdagi birinchisi), xarita masshtabi ham */
function setAll(on: boolean): void {
  const ids = allIds();
  S.on = on ? [...S.on, ...ids.filter(id => !S.on.includes(id))] : S.on.filter(id => !ids.includes(id));
  if (!(S.act && isOn(S.act))) S.act = on ? ids[0] : undefined;
  save();
  renderLeft(); renderRight(); paint();
  if (on) ensure();
  computeNet();
}

/* ---------------- chizish: lineyka, maydon, uchastka ---------------- */
type DrawKind = 'ruler' | 'area' | 'site' | 'iz';
const isLine = (k: DrawKind) => k === 'ruler' || k === 'iz';
let drawing: { kind: DrawKind; pts: LngLat[] } | null = null, measure = '';
const kxy = (c: LngLat) => [111_320 * Math.cos(c[1] * Math.PI / 180), 111_132] as const;
function ringArea(r: LngLat[]): number { const [kx, ky] = kxy(r[0]); let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += (p[0] * kx) * (q[1] * ky) - (q[0] * kx) * (p[1] * ky); } return Math.abs(a / 2); }
function lineLen(r: LngLat[]): number { let L = 0; for (let i = 1; i < r.length; i++) L += distM(r[i - 1], r[i]); return L; }
function ringPerim(r: LngLat[]): number { return lineLen([...r, r[0]]); }
/** Ekotizimdagi umumiy hudud («kps_site»: ring — [kenglik, uzunlik]) */
function kpsSite(): LngLat[] | null { try { const o = JSON.parse(localStorage.getItem(scoped('kps_site')) || 'null'); if (o && Array.isArray(o.ring) && o.ring.length > 2) return o.ring.map((p: number[]) => [+p[1], +p[0]] as LngLat); } catch { /* */ } return null; }
function setSite(r: LngLat[] | null, write = true): void {
  S.site = r; save();
  if (r) setSvcThumb(ctxProject(), ringSvg(r as [number, number][]));   // 23.11: Loyihalarim kartasi — hudud chizmasi
  if (write) try { if (r) localStorage.setItem(scoped('kps_site'), JSON.stringify({ t: Date.now(), mode: 'poly', ring: r.map(p => [+p[1].toFixed(6), +p[0].toFixed(6)]), center: null, r: null, areaM2: Math.round(ringArea(r)), src: 'joyshunos' })); } catch { /* */ }
  renderLeft(); renderRight(); paintDraw(); if (mode === 'axo') axBuild();
}
function startDraw(k: DrawKind): void {
  drawing = drawing?.kind === k ? null : { kind: k, pts: [] }; measure = drawing ? tr(k === 'iz' ? 'Yoʻl nuqtalarini bosing; ikki marta bosish yoki Enter — tugatish, Esc — bekor.' : k === 'ruler' ? 'Nuqtalarni bosing; ikki marta bosish yoki Enter — tugatish, Esc — bekor.' : 'Burchaklarni bosing; ikki marta bosish, Enter yoki birinchi nuqta — yopish, Esc — bekor.') : '';
  if (map) { if (drawing) map.doubleClickZoom.disable(); else map.doubleClickZoom.enable(); map.getCanvas().style.cursor = drawing ? 'crosshair' : ''; }
  renderLeft(); paintDraw();
}
function finishDraw(): void {
  const d = drawing; if (!d) return;
  if (d.kind === 'iz') { measure = ''; if (d.pts.length > 1) izSetRoute(d.pts); }
  else if (d.kind === 'ruler') { measure = d.pts.length > 1 ? tf('Uzunlik: ${l} m (${n} nuqta)', { l: fmt(lineLen(d.pts)), n: d.pts.length }) : ''; }
  else if (d.pts.length > 2) {
    if (d.kind === 'area') measure = tf('Maydon: ${a} m² (${h} ga) · perimetr ${p} m', { a: fmt(ringArea(d.pts)), h: fmt(ringArea(d.pts) / 10000, 2), p: fmt(ringPerim(d.pts)) });
    else { measure = ''; setSite(d.pts); }
  }
  lastShape = d.kind === 'site' || d.kind === 'iz' ? null : { kind: d.kind, pts: d.pts };
  drawing = null; if (map) { map.doubleClickZoom.enable(); map.getCanvas().style.cursor = ''; }
  renderLeft(); paintDraw();
}
let lastShape: { kind: DrawKind; pts: LngLat[] } | null = null;
function drawClick(c: LngLat, px: { x: number; y: number }): void {
  const d = drawing!; 
  if (!isLine(d.kind) && d.pts.length > 2 && map) { const f = map.project(d.pts[0] as [number, number]); if (Math.hypot(f.x - px.x, f.y - px.y) < 10) { finishDraw(); return; } }
  d.pts.push(c);
  measure = isLine(d.kind) ? tf('Uzunlik: ${l} m', { l: fmt(lineLen(d.pts)) }) : d.pts.length > 2 ? tf('Maydon: ${a} m² (${h} ga)', { a: fmt(ringArea(d.pts)), h: fmt(ringArea(d.pts) / 10000, 2) }) : tr('Yana burchak bosing…');
  renderLeft(); paintDraw();
}
function paintDraw(): void {
  const m = map; if (!m || !m.getSource('joy-draw')) return;
  const feats: unknown[] = [], sh = drawing ?? lastShape;
  if (sh && sh.pts.length) {
    const closed = !isLine(sh.kind) && (!drawing || sh.pts.length > 2);
    feats.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: closed && !drawing ? [...sh.pts, sh.pts[0]] : sh.pts } });
    if (!isLine(sh.kind) && sh.pts.length > 2) feats.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...sh.pts, sh.pts[0]]] } });
    sh.pts.forEach(p => feats.push(pt(p, { v: 1 })));
  }
  (m.getSource('joy-draw') as GeoJSONSource).setData(fc(feats) as never);
  (m.getSource('joy-site') as GeoJSONSource).setData(fc(S.site ? [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...S.site, S.site[0]]] } }] : []) as never);
}

/* ---------------- oʻng ustun: joy pasporti ---------------- */
let catOpen = false;
function card(l: LayerDef, srcChip: string, big: string | Node, sub: (string | Node)[], extra?: Node | null, st?: Ld<unknown>): HTMLElement {
  const body = !st || st.st === 'ok'
    ? [h('div', { class: 'big' }, big), h('div', { class: 'sub' }, ...sub)]
    : st.st === 'err' ? [h('div', { class: 'sub err' }, tr('Yuklanmadi'), ': ', st.err ?? ''), h('button', { type: 'button', class: 'btn btn-sm', onclick: () => { retry(l.id); } }, tr('Qayta urinish'))]
      : [h('div', { class: 'sub kut' }, kutYoz(tr('Yuklanmoqda…')))];
  // 01.12: karta holati — yorliqlarda belgi, albom va hisobot yuklanayotgan qatlamni kutadi (load); na — natija bor, lekin qiymat yoʻq («—»)
  const state = st && st.st !== 'ok' ? (st.st === 'err' ? 'err' : 'load') : big === '…' ? 'load' : typeof big === 'string' && (!big.trim() || big === '—') ? 'na' : 'ok';
  return h('article', { class: 'joy-card', 'data-card': l.id, 'data-st': state, style: `--lc:${l.color}` },
    h('header', {}, h('button', { type: 'button', class: 'lt', style: `--lc:${l.color}`, 'aria-label': tf('${n} — faol qatlam', { n: tr(l.name) }), onclick: () => setAct(l.id) }, layerIcon(l.id)), h('span', { class: 'nm' }, tr(l.name)), extra ?? null, l.beta ? h('span', { class: 'chip beta' }, 'beta') : null, h('span', { class: 'chip' }, srcChip)),
    ...body);
}
/* ---------------- «Reja»: bosh reja va yer uchastkalari (17.12) ---------------- */
const rjBack = () => h('button', { type: 'button', class: 'btn btn-sm btn-ghost', id: 'joyRjAll', onclick: () => { rjSel = null; renderRight(); paint(); } }, tr('Butun hudud'));
function zoneRows(z: GpZone): (string | Node)[] {
  const lim = [z.floors ? tf('≤ ${n} qavat', { n: fmt(z.floors) }) : tr('qavat chegarasi belgilanmagan'), z.cover ? tf('zichlik ≤ ${p} %', { p: fmt(z.cover) }) : '', z.far ? `FAR ${fmt(z.far, 1)}` : ''].filter(Boolean).join(' · ');
  const where = [strLabel(z.core), z.ha ? tf('${a} ga', { a: fmt(z.ha, 2) }) : '', z.mahalla ?? ''].filter(Boolean).join(' · ');
  return [[strLabel(z.strategy), strLabel(z.work)].filter(Boolean).join(' · ') || tr('Strategiya koʻrsatilmagan'), h('br'), lim, ...(where ? [h('br'), where] : [])];
}
function gpCard(l: LayerDef): HTMLElement {
  const g = D.gp.v, src = (d?: string) => h('span', { class: 'src' }, `${GENPLAN_SITE}${d ? ` · ${tf('tahrir ${d}', { d })}` : ''} · ${tr('rasmiy koʻchirma emas')}`);
  if (D.gp.st !== 'ok' || !g) return card(l, 'geoportal', '…', [], null, D.gp);
  if (!g.zones.length) return card(l, 'geoportal', '—', [tr('Bu joy uchun shahar bosh rejasi geoportalda yoʻq.'), h('br'), h('span', { class: 'src' }, tr('Davlat shaharsozlik kadastri geoportali (dshk.shaffofqurilish.uz) — faqat bosh rejasi joylangan aholi punktlari.'))]);
  const sel = rjSel?.k === 'gp' ? g.zones[rjSel.i] : undefined;
  if (sel) return card(l, 'geoportal', tr(gpCat(sel)), [...(sel.street ? [tr('Koridor chegarasi — qizil chiziq; ichi koʻcha va yoʻllar uchun.')] : zoneRows(sel)), h('br'), src(sel.edited), h('br'), rjBack()]);
  const s = rejaSum(g.zones, S.c, S.r), z = s.zone;
  const fit = s.fit === 'ok' ? tr('mos') : s.fit === 'no' ? tr('mos emas') : s.fit === 'street' ? tr('koʻcha koridorida') : tr('aniqlanmadi');
  return card(l, 'geoportal', s.street ? tr('Qizil chiziq — koʻcha koridori') : z ? tr(gpCat(z)) : '—', [
    ...(z ? [...zoneRows(z), h('br')] : s.street ? [] : [tr('Nuqta bosh reja zonalariga tushmadi.'), h('br')]),
    s.redM != null ? tf('Qizil chiziqqacha ${m} m', { m: fmt(s.redM) }) : tr('Doirada qizil chiziq koridori ajratilmagan'), h('br'),
    ...(s.fit ? [h('span', { id: 'joyGpFit' }, tr('Yangi qurilish (talqin)'), ': ', h('b', {}, fit)), h('br')] : []),
    tf('Doirada ${z} zona, ${r} ta qizil chiziq koridori', { z: fmt(s.nZones), r: fmt(s.nRed) }), g.failed ? ` · ${tf('${n} ta plitka kelmadi', { n: g.failed })}` : '', h('br'),
    h('span', { class: 't-small' }, tr('Zonani bosing — pasport.')), h('br'), src(z?.edited)]);
}
/** Doiraga tegadigan uchastkalar (17.12, C varianti: son va afsona — faqat shular; yuklangan plitkalarda doiradan tashqaridagilar ham bor) */
/** Doiradan tashqaridagi kontur shaffofligi (fokusdagi qatlam uchun) */
const RJ_FAINT = 0.85;
let kdNearMemo: { a: KdParcel[]; c: string; r: number; v: KdParcel[] } | null = null;
function kdNear(a: KdParcel[]): KdParcel[] {
  const c = S.c.join();
  if (!kdNearMemo || kdNearMemo.a !== a || kdNearMemo.c !== c || kdNearMemo.r !== S.r) kdNearMemo = { a, c, r: S.r, v: inCircle(a, S.c, S.r) };
  return kdNearMemo.v;
}
function kdCard(l: LayerDef): HTMLElement {
  const k = D.kd.v;
  if (D.kd.st !== 'ok' || !k) return card(l, 'NGIS', '…', [], null, D.kd);
  const src = h('span', { class: 'src' }, `${KADASTR_SITE} · ${k.at} · ${tr('rasmiy koʻchirma emas; kadastr raqami koʻrsatilmaydi')}`);
  if (!k.parcels.length) return card(l, 'NGIS', '—', [tr('Bu joy uchun kadastr uchastkalari topilmadi.'), h('br'), src]);
  const rows = (p: KdParcel): (string | Node)[] => [...(p.toifa || p.maqsad ? [tr('Yer toifasi'), ': ', tr(p.toifa || p.maqsad), h('br')] : []), tr('Maydon'), ': ', `${fmt(p.m2)} m²`, ...(p.tuman ? [h('br'), tr('Tuman'), ': ', p.tuman] : []), ...(p.mahalla ? [h('br'), tr('Mahalla'), ': ', p.mahalla] : [])];
  const sel = rjSel?.k === 'kd' ? k.parcels[rjSel.i] : undefined;
  if (sel) return card(l, 'NGIS', tr(sel.turi), [...rows(sel), h('br'), src, h('br'), rjBack()]);   // sarlavha — qisqa tur; uzun toifa nomi qatorda
  const n = kdCounts(kdNear(k.parcels)), p0 = parcelAt(k.parcels, S.c);
  return card(l, 'NGIS', tf('${n} uchastka', { n: fmt(n.n) }), [
    tf('turar: ${a}, noturar: ${b}', { a: fmt(n.turar), b: fmt(n.n - n.turar) }), h('br'),
    p0 ? h('span', { id: 'joyKdAt' }, tr('Nuqtada'), ': ', h('b', {}, tr(p0.turi)), ` · ${fmt(p0.m2)} m²`) : tr('Nuqtada kadastr uchastkasi yoʻq.'), h('br'),
    ...(S.r > RJ_KD_R ? [h('span', { class: 't-small' }, tf('Uchastkalar — markazdan ${r} m gacha.', { r: fmt(RJ_KD_R) })), h('br')] : []),
    ...(k.cut ? [h('span', { class: 'err', id: 'joyKdCut' }, tr('Portal qisman javob berdi — qatlam toʻliq boʻlmasligi mumkin.')), h('br')] : []),
    h('span', { class: 't-small' }, tr('Uchastkani bosing — pasport.')), h('br'), src]);
}
/** Faol «Reja» qatlamida doira ichida bosish — zona yoki uchastka tanlanadi (kartada pasport); boʻsh joy — tanlov bekor yoki nuqta koʻchadi */
function rjPick(pt: { x: number; y: number }, c: LngLat): boolean {
  const a = actId(), m = map; if ((a !== 'boshreja' && a !== 'uchastka') || !m || distM(S.c, c) > S.r) return false;
  const ids = (a === 'uchastka' ? ['joy-kd-f'] : ['joy-gp-r', 'joy-gp-f']).filter(id => m.getLayer(id));
  const f = ids.length ? m.queryRenderedFeatures([pt.x, pt.y], { layers: ids })[0] : undefined;
  if (!f) { if (rjSel) { rjSel = null; return true; } return false; }
  rjSel = { k: a === 'uchastka' ? 'kd' : 'gp', i: Number(f.properties?.i) }; return true;
}
function paintReja(m: MLMap): void {
  if (!m.getSource('joy-gp')) return;
  const g = isOn('boshreja') ? D.gp.v : undefined, kd = isOn('uchastka') ? D.kd.v : undefined, gOn = !!g?.zones.length, kOn = !!kd?.parcels.length;
  if (gOn) { const st = V('boshreja').st as GpStyle, k = `${S.c.join()}|${S.r}|${st}|${g!.at}|${g!.zones.length}`; if (k !== gpKey) { gpKey = k; (m.getSource('joy-gp') as GeoJSONSource).setData(fc(gpFeatures(g!.zones, st, S.c, S.r)) as never); } }
  for (const id of ['joy-gp-o', 'joy-gp-f', 'joy-gp-l', 'joy-gp-r', 'joy-gp-rl']) m.setLayoutProperty(id, 'visibility', gOn ? 'visible' : 'none');
  if (kOn) { const st0 = V('uchastka').st as KdStyle, st: KdStyle = st0 === 'kontur' ? 'turi' : st0, k = `${S.c.join()}|${S.r}|${st}|${kd!.at}|${kd!.parcels.length}`; if (k !== kdKey) { kdKey = k; (m.getSource('joy-kd') as GeoJSONSource).setData(fc(kdFeatures(kd!.parcels, st, S.c, S.r)) as never); } }
  for (const id of ['joy-kd-o', 'joy-kd-f', 'joy-kd-l']) m.setLayoutProperty(id, 'visibility', kOn ? 'visible' : 'none');
  const sel = rjSel?.k === 'gp' && gOn ? g!.zones[rjSel.i] : undefined, selP = rjSel?.k === 'kd' && kOn ? kd!.parcels[rjSel.i] : undefined;
  const sk = sel || selP ? `${rjSel!.k}|${rjSel!.i}|${gpKey}|${kdKey}` : '';
  if (sk !== rjSelKey) { rjSelKey = sk; (m.getSource('joy-rjsel') as GeoJSONSource).setData(fc(sel ? gpFeatures([sel], 'funksiya') : selP ? kdFeatures([selP], 'turi') : []) as never); }
  m.setLayoutProperty('joy-rjsel', 'visibility', sk ? 'visible' : 'none');
}
function renderRight(): void {
  pass.hidden = isK();
  if (isK()) { right.hidden = false; right.replaceChildren(...streetRight()); streetStrip(strip); return; }
  strip.hidden = true;
  renderRightH();
}
function renderRightH(): void {
  const L = (id: LayerId) => LAYERS.find(l => l.id === id)!;
  const cards: HTMLElement[] = [];
  const addr = D.addr.st === 'ok' ? D.addr.v! : D.addr.st === 'load' ? tr('Manzil aniqlanmoqda…') : `${S.c[1].toFixed(4)}, ${S.c[0].toFixed(4)}`;
  renderPass(addr);

  if (isOn('relyef') || isOn('nishab')) {
    const t = D.ter.v?.s;
    cards.push(card(L('relyef'), 'AWS Terrain', t ? `${fmt(t.min)}–${fmt(t.max)} m` : '—',
      t ? [tf('Nishab oʻrtacha ${a} %, keskin joylarda (90-persentil) ${b} %', { a: fmt(t.slopeMean, 1), b: fmt(t.slopeP90, 1) }), t.downhill != null ? ` · ${tf('pasayish — ${d}ga', { d: tr(dir8(t.downhill)) })}` : ` · ${tr('deyarli tekis')}`, h('br'),
        h('span', { class: 'src' }, tr('AWS Terrain Tiles: SRTM va boshqa ochiq DEM, ~30 m; binolar balandligi ham kirgan boʻlishi mumkin (DSM). Nishab — shu relyefdan.'))] : [],
      null, D.ter));
  }
  if (isOn('shamol')) {
    const w0 = D.wind.v, w = windV();
    cards.push(card(L('shamol'), w ? srcShort(w.src) : 'EPW', w ? tr(dir8(w.w.k * 22.5)) : '—',
      w0?.pending ? [h('span', { class: 'src', id: 'windEra' }, tr(w0.pending === 'power' ? 'NASA POWER maʼlumoti tayyorlanmoqda — bir necha daqiqada oʻzi yangilanadi.' : 'ERA5 maʼlumoti tayyorlanmoqda (Copernicus navbati) — bir necha daqiqada oʻzi yangilanadi.'))]
      : w0?.far ? [h('span', { class: 'err', id: 'windFar' }, tf('Eng yaqin iqlim stansiyasi (${n}) ${k} km uzoqda — bu hudud uchun shamol maʼlumoti ishonchli emas.', { n: w0.name, k: fmt(w0.km) })), h('br'), h('span', { class: 'src' }, tr('Global shamol maʼlumoti (ERA5, NASA POWER) hozir olinmadi.'))]
      : w ? [tf('Ustun yoʻnalish (qayerdan) — vaqtning ${p} %; oʻrtacha ${v} m/s; tinch ${c} %.', { p: fmt(w.w.share * 100), v: fmt(w.w.mean, 1), c: fmt(w.w.calm * 100) }), h('br'),
        h('span', { class: 'src', id: 'windSrc' }, w.src === 'era5' ? tf('ERA5 (Copernicus) · 0,25° katak, ${k} km · 2015–2024', { k: fmt(w.km, 1) }) : w.src === 'power' ? tf('NASA POWER · 0,5° katak, ${k} km · 2015–2024', { k: fmt(w.km, 1) }) : tf('Stansiya: ${n}, ${k} km · TMYx 2011–2025', { n: w.name, k: fmt(w.km, 1) }))] : [],
      null, D.wind));
  }
  if (isOn('xizmat')) {
    const p = D.poi.v?.pErr ? undefined : D.poi.v, cnt = p ? countPoi(p.pois, S.c, S.r, SVC_KINDS) : [];
    const tot = cnt.reduce((a, c) => a + c.n, 0);
    // E2 (11.11): xulosa 3 holatda — «Topildi — N m (OSM / siz qoʻshgan)», «OSM maʼlumotida topilmadi — joyida tekshiring» + qoʻshish; «yoʻq» deyilmaydi
    const rows = p ? svcRows(p.pois, S.added ?? [], S.c, ['bekat', 'maktab', 'mtm', 'poliklinika', 'dorixona'], k => svcDef(k).r) : [];
    const stChip = (st: string, r: number) => st === 'ok' ? h('span', { class: 'chip ok' }, tr('Topildi')) : st === 'far' ? h('span', { class: 'chip na' }, tf('${r} m dan uzoq', { r })) : st === 'own' ? h('span', { class: 'chip na' }, tr('hisobga kirmagan')) : h('span', { class: 'chip warn' }, tr('Topilmadi'));
    const svcRow = (x: ReturnType<typeof svcRows>[number]) => h('li', { class: 'joy-svc', 'data-svc': x.kind, 'data-st': x.st },
      h('div', { class: 'r1' }, h('span', {}, tr(svcDef(x.kind).name)), stChip(x.st, x.r)),
      x.osm == null && x.own == null
        ? h('div', { class: 'r2' }, tr('OSM maʼlumotida topilmadi — joyida tekshiring.'), h('button', { type: 'button', class: 'btn btn-sm', 'data-add': x.kind, onclick: () => startPlace(x.kind) }, `+ ${tr('Xaritaga qoʻshish')}`))
        : h('div', { class: 'r2 mono' }, ...[x.osm != null ? h('span', {}, `${fmt(x.osm)} m · OSM`) : null, x.own != null ? h('span', {}, `${fmt(x.own)} m · ${tr('siz qoʻshgan')}`) : null].filter(Boolean) as HTMLElement[]));
    cards.push(card(L('xizmat'), 'OSM', p ? tf('${n} obyekt', { n: tot }) : '—',
      p ? [cnt.filter(c => c.n).map(c => `${tr(SVC_SHORT[c.kind])} ${c.n}`).join(' · ') || tr('Doira ichida OSM obyekti topilmadi'),
        h('ul', { class: 'joy-norm joy-svcs' }, ...rows.map(svcRow)),
        h('button', { type: 'button', class: 'btn btn-sm btn-ghost', id: 'joyAddObj', onclick: () => startPlace(placing ? null : 'mtm') }, placing ? tr('Qoʻshishni bekor qilish') : `+ ${tr('Obyekt qoʻshish')}`),
        h('span', { class: 'src' }, tr('Eng yaqini (toʻgʻri chiziq) va meʼyor: ShNQ 2.07.01-23, 38-jadval; bekat — 382-band. OSM toʻliq emas: «kamida shuncha».'))] : [],
      null, poiLd()));
  }
  if (isOn('boshreja')) cards.push(gpCard(L('boshreja')));
  if (isOn('uchastka')) cards.push(kdCard(L('uchastka')));
  if (isOn('raqobat')) {
    const cat = CATS.find(c => c.id === S.cat) ?? CATS[0], list = D.comp.v ?? [], inR = list.filter(c => c.d <= S.r);
    const pickBtn = h('button', { type: 'button', class: 'joy-cat', 'aria-expanded': catOpen, 'aria-haspopup': 'listbox', onclick: () => { catOpen = !catOpen; renderRight(); } }, tr(cat.name), ic(ICON.chev));
    const menu = catOpen ? h('div', { class: 'joy-menu', role: 'listbox' }, ...CATS.map(c => h('button', { type: 'button', role: 'option', 'aria-selected': c.id === S.cat, onclick: () => { catOpen = false; S.cat = c.id; save(); D.comp = { st: 'idle' }; renderRight(); ensure(); } }, tr(c.name)))) : null;
    const el = card(L('raqobat'), 'OSM', D.comp.st === 'ok' ? tf('${n} ta', { n: inR.length }) : '—',
      D.comp.st === 'ok' ? [inR.length ? tf('Eng yaqini ${d} m · ${r} m ichida', { d: fmt(inR[0].d), r: S.r }) : list.length ? tf('${r} m ichida yoʻq; eng yaqini ${d} m', { r: S.r, d: fmt(list[0].d) }) : tr('Yaqin atrofda topilmadi')] : [],
      null, D.comp);
    el.querySelector('header')!.after(h('div', { class: 'joy-catw' }, pickBtn, menu));
    cards.push(el);
  }
  if (isOn('yuza')) {   // 13.11 (kanvas 15): OSM dan yuza tasnifi — taxminiy
    const y = yuzaNow(), sh = y?.share, P = (k: YuzaK) => fmt(Math.round((sh?.[k] ?? 0) * 100));
    cards.push(card(L('yuza'), 'OSM', sh ? tf('${p} % qattiq yuza', { p: fmt(Math.round((sh.tom + sh.yol) * 100)) }) : '—',
      sh ? [tr('Qattiq yuza — tom va yoʻl: issiqlik orolining asosiy manbai.'), h('br'),
        h('ul', { class: 'joy-norm' }, ...YUZA_K.map(([k, c, n]) => h('li', {}, h('span', {}, h('i', { style: `display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px;background:${c}` }), tr(n)), h('b', {}, `${P(k)} %`), h('em', {}, tr('doiraning'))))),
        h('span', { class: 'src' }, tr('OSM binolar, yoʻllar (kenglik — koʻcha toifasidan, taxminiy), yashil va suv maydonlari. «Qolgan» — hovli, ochiq joy va xaritalanmagan qism; OSM da yashillik kam chizilgan boʻlishi mumkin. Aniq tasnif — Sentinel-2 NDVI yoki aerofoto bilan.'))] : [],
      null, sh ? undefined : axMsg && !axBusy && !axBundle ? { st: 'err', err: axMsg } : { st: 'load' }));   // 01.12: binolar yuklanmasa — «Yuklanmoqda» da abadiy qolardi
  }
  if (isOn('uylar') && !inTash(S.c)) {   // 13.11: Toshkentdan tashqarida — global aholi zichligi (GHS-POP)
    const pw = POP.key === popKey() ? POP.v : undefined, k = pw ? popStats(pw, S.c, S.r) : null, st = V('uylar').st;
    // 05.12 (sinov 3): «~0 kishi» — model natijasi 50 dan kam boʻlsa «0» emas, aniq yoziladi
    cards.push(card(L('uylar'), 'GHS-POP 2025', k ? (k.aholi < 50 ? tr('< 50 kishi (model)') : tf('~${n} kishi', { n: fmt(Math.round(k.aholi / 100) * 100) })) : '—',
      !k ? [] : [tf('Zichlik ${z} kishi/ga', { z: fmt(k.zich) }), h('br'),
        st !== 'aholi' ? h('span', {}, tr('Uylar yoshi va seysmik toifa — faqat Toshkent (kadastr); bu yerda aholi zichligi koʻrsatiladi.'), h('br')) : '',
        h('span', { class: 'src' }, tr('GHS-POP R2023A (JRC, Yevropa Komissiyasi), 2025-yil holati, 3″ ≈ 90 m katak: aholi roʻyxati qurilgan hajm boʻyicha taqsimlangan — model, haqiqiy sanoq emas. Batafsilroq shahar maʼlumoti boʻlsa, oʻsha ishlatiladi (hozir — Toshkent kadastri).'),
          pw?.hromada ? ' ' + tf('Model hromada aholisiga moslangan: ${nom}, ${n} kishi (НСЗУ deklaratsiyalari, ${sana}), × ${k}.', { nom: hromNom(pw.hromada), n: fmt(pw.hromada.n26), sana: HROM_SANA.n26, k: fmt(pw.hromada.k, 2) }) : '')],
      null, POP.key === popKey() ? POP : { st: 'load' }));
  } else if (isOn('uylar')) {
    const g = KAD.v, st = V('uylar').st, inC = !!g && kadCovers(g, S.c[0], S.c[1]), k = g && inC ? kadStats(g, S.c, S.r) : null, n0 = (v: number) => fmt(v);
    const rows: [string, string, number][] = !k ? [] : st === 'yosh' ? KAD_ERA.map(([, , c, nm], i) => [V('uylar').p === 1 ? KAD_ERA_MONO[i] : c, nm, k.era[i]]) : st === 'seysmik' ? KAD_SEI.map(([s2, c, nm]) => [c, nm, k.sei[s2]]) : [];
    // 05.12 (sinov 3): kadastr doirada birorta uy bermasa — bu «0 kishi» emas, maʼlumot yoʻq (kadastr chegarasi, yangi hudud)
    const kNone = !!k && k.aholi < 1 && !k.kku;
    cards.push(card(L('uylar'), tr('kadastr 2023'), k && !kNone ? tf('~${n} kishi', { n: n0(Math.round(k.aholi / 100) * 100) }) : kNone ? tr('maʼlumot yoʻq') : '—',
      !g ? [] : !inC ? [tr('Maʼlumot hozircha faqat Toshkent shahri uchun.')] : kNone ? [tr('Kadastrda bu doirada uy yoʻq — hudud kadastrga kirmagan boʻlishi mumkin (yangi yoki chekka hudud). Aholi 0 deb olinmaydi — joyida tekshiring.')] : [
        tf('Zichlik ${z} kishi/ga · koʻp kvartirali uylar ${u} ta', { z: n0(k!.zich), u: k!.kku }), k!.yilMed ? h('span', {}, ' · ', tf('qurilgan yili medianasi ${y}', { y: k!.yilMed })) : '', h('br'),
        rows.length ? h('ul', { class: 'joy-norm' }, ...rows.map(([c, nm, v]) => h('li', {}, h('span', {}, h('i', { style: `display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px;background:${c}` }), tr(nm)), h('b', {}, String(v)), h('em', {}, tr('uy'))))) : '',
        st === 'seysmik' ? h('span', {}, tr('Saralash: qaysi uyni birinchi tekshirish kerak — devor materiali va qurilgan davr boʻyicha; ekspertiza emas.'), h('br')) : '',
        isOwner() ? (() => { const ob = kadOwnerFeats(); return ob ? h('span', {}, h('b', {}, tr('Siz uchun — bino darajasida')), ': ', tf('${n} ta uy · ~${a} kishi (koʻp kvartirali, shaxsiy qatlamingiz)', { n: ob.n, a: fmt(ob.aholi) }), h('br'))
          : h('span', { class: 't-small' }, h('span', { class: 'joy-hint' }, tr('Bino darajasi (faqat siz uchun): «Ijtimoiy skaner» → «Mening maʼlumotim» ga kadastr GeoJSON ni yuklang.')), h('br')); })() : '',
        h('span', { class: 'src' }, tr('Toshkent shahar GIS (kadastr), 2023-iyun. Hamma uchun — 50 m katakka umumlashtirilgan; aholi taxminiy (xonadon × 3,54, har yakka uy — bitta xonadon). Bino darajasi — egasining shaxsiy qatlamida (Ijtimoiy skaner).'))],
      null, KAD));
  }
  if (isOn('narx')) {
    const d = D.narx.v, k = katOf(V('narx').st), has = !!d && hasKat(d, k), a = d && has ? narxAt(d, k, S.c) : null, city = d?.shahar?.[k], dp = narxDp(k);
    // ijara — $/m² oyiga: tarjima qilingan matnlardagi «$/m²» birligini almashtiramiz (yangi kalit qoʻshmasdan)
    const U = isIjara(k) ? tr('$/m²·oy') : '$/m²', u = (x: string) => (isIjara(k) ? x.replace(/\$\/[mм]²/g, U) : x), nf = (v: number) => fmt(v, dp);
    cards.push(card(L('narx'), 'uybor.uz', a?.median != null ? `${nf(a.median)} ${U}` : '—',
      d && !has ? [tr('Maʼlumot yoʻq'), h('br'), h('span', { class: 'src' }, u(tf('uybor.uz eʼlonlari, ${s}. Soʻralgan narx, bitim narxi emas: auksion, takror va chetki qiymatlar chiqarilgan. Katak — ${w} m; 5 tadan kam eʼlonli katakda narx koʻrsatilmaydi.', { s: d.sana, w: fmt(narxSize(k)) })))]
      : d && a ? [
        a.median != null ? u(tf('Katakda ${n} ta eʼlon; oʻrtadagi yarmi ${a}–${b} $/m².', { n: a.n, a: nf(a.p25!), b: nf(a.p75!) })) : a.inCity ? tr('Bu katakda eʼlon kam (5 tadan kam) — narx koʻrsatilmaydi.') : tr('Maʼlumot hozircha faqat Toshkent shahri uchun.'), h('br'),
        a.rank != null ? h('span', {}, tf('Shahar kataklarining ${p} %idan qimmat.', { p: a.rank }), h('br')) : '',
        // 05.12 (sinov 4): shahardan tashqarida Toshkent medianasi koʻrsatilmaydi — ekonomikaga notoʻgʻri narx boʻlib oʻtardi
        city && a.inCity ? h('span', {}, u(tf('Toshkent medianasi: ${m} $/m² (${n} ta eʼlon).', { m: nf(city[1]), n: city[0] })), h('br')) : '',
        h('span', { class: 'src' }, u(tf('uybor.uz eʼlonlari, ${s}. Soʻralgan narx, bitim narxi emas: auksion, takror va chetki qiymatlar chiqarilgan. Katak — ${w} m; 5 tadan kam eʼlonli katakda narx koʻrsatilmaydi.', { s: d.sana, w: fmt(narxSize(k)) })))] : [],
      null, D.narx));
  }
  const busy0: Ld<unknown> = D.poi.st !== 'ok' ? D.poi : { st: 'load' };
  const busyOf = (j: NmJob): Ld<unknown> => (D.poi.st === 'ok' && NM?.err?.[j] ? { st: 'err', err: NM.err[j]!.msg } : busy0);
  if (isOn('piyoda')) {
    const r = NM?.reach, nr = NM?.near ?? {}, ha = (m2: number) => fmt(m2 / 10000, 1);
    const all = NM?.pers === 'hammasi';
    cards.push(card(L('piyoda'), tr('OSM tarmoq'), r ? (all ? tf('${a} → ${b} ga · 10 daqiqa', { a: ha(r.area[0]), b: ha(r.area[r.area.length - 1]) }) : tf('${h} ga · 15 daqiqa', { h: ha(r.area[2]) })) : '—',
      r ? [all ? h('ul', { class: 'joy-norm' }, ...PERSONA_ALL.map((p, i) => h('li', {}, h('span', {}, h('i', { style: `display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px;background:${p.col}` }), tr(p.name)), h('b', {}, tf('${a} ga', { a: ha(r.area[i]) })), h('em', {}, `${fmt(p.v, 1)} km/soat`)))) : tf('5 daqiqa: ${a} ga · 10 daqiqa: ${b} ga · 15 daqiqa: ${c} ga (yoʻllardan 40 m)', { a: ha(r.area[0]), b: ha(r.area[1]), c: ha(r.area[2]) }), h('br'),
        // 05.12 (sinov 6): «5 daqiqa — 0,0 ga» sababsiz chiqardi
        r.area[0] < 100 ? h('div', { class: 'joy-hint', id: 'joyWalkZero' }, tr('5 daqiqalik hudud ≈ 0: markaz yaqinida OSM piyoda yoʻli yoʻq (tarmoqdan tashqarida). Markazni yoʻlga yaqinroq qoʻying yoki OSM yoʻllari yuklanganini tekshiring.')) : '',
        r.directness != null ? tf('Tarmoq toʻgʻriligi: ${d} (1 — toʻgʻri chiziq; 0,7 dan past — aylanma yoʻllar)', { d: fmt(r.directness, 2) }) : '',
        D.poi.v?.pErr ? h('div', { class: 'sub' }, tr('Xizmat obyektlari yuklanmadi — ularga masofa keyin koʻrsatiladi (Xizmatlar kartasida «Qayta urinish»).')) : h('ul', { class: 'joy-norm' }, ...(['bekat', 'metro', 'maktab', 'mtm', 'dorixona'] as Svc[]).map(k => { const d = nr[k], def = svcDef(k); return h('li', { class: d != null && d <= def.r ? 'ok' : 'warn' }, h('span', {}, tr(def.name)), h('b', {}, d == null ? tr('topilmadi') : tf('${m} m · ${t} daq', { m: fmt(d), t: Math.round(d / (WALK * (PERSONA[pers()]?.v / 5 || 1))) })), h('em', {}, `≤ ${def.r} m`)); })),
        h('span', { class: 'src' }, tr('Masofa — piyoda tarmogʻi boʻylab (Dijkstra, 5 km/soat). Meʼyor: ShNQ 2.07.01-23, 38-jadval; bekat — 382-band.'), pers() !== 'yosh' && PERSONA[pers()] ? ` ${tf('Vaqt — ${n} uchun (tezlik taxminiy).', { n: tr(PERSONA[pers()].note) })}` : all ? ` ${tr('Har persona — 10 daqiqa, tezliklar taxminiy; aravacha uchun zinapoya va bordyur hali hisobga olinmagan.')}` : '', D.poi.v?.rSrc === 'ofm' ? ` ${tr('Yoʻllar — OpenFreeMap plitkalaridan (soddalashtirilgan, tarmoqning bir qismi uzilgan boʻlishi mumkin).')}` : '')] : [],
      null, r ? undefined : busyOf('reach')));
  }
  if (isOn('skaner')) {
    const r = SK?.res, sel = r && skSel != null ? r.b[skSel] : null, R = (k: Svc) => svcDef(k).r;
    const dTxt = (b: NonNullable<typeof sel>, i: number) => { const d = Math.min(...SK_DIMS[i].kinds.map(k => b.d[k] ?? Infinity)); return Number.isFinite(d) ? `${fmt(d)} m` : tr('topilmadi'); };
    const norm = (i: number) => `≤ ${SK_DIMS[i].kinds.map(R).join(' / ')} m`;
    const busySk: Ld<unknown> = poiLd().st === 'err' ? poiLd() : axMsg && !axBusy && !axBundle ? { st: 'err', err: axMsg } : skErr && !SK ? { st: 'err', err: skErr.msg } : { st: 'load' };
    const low = r ? r.bins[0] + r.bins[1] : 0;
    cards.push(card(L('skaner'), 'OSM', sel ? `${sel.comp} / 100` : r ? tf('${n} bino · oʻrtacha ${c}', { n: fmt(r.b.length), c: r.comp }) : '—',
      r ? [
        sel ? h('span', {}, tf('Bino: iz maydoni ${a} m², balandligi ≈ ${h} m (OSM yoki taxmin).', { a: fmt(SK!.area[skSel!]), h: fmt(SK!.h[skSel!]) }), h('br'),
          sel.s[sel.weak] < 100 ? h('b', { style: `color:${SK_COL[SK_DIMS[sel.weak].id]}` }, tf('Asosiy bosim: ${n} — ${v} ball.', { n: tr(SK_DIMS[sel.weak].name), v: sel.s[sel.weak] })) : tr('Barcha yoʻnalishlar meʼyor radiusi ichida.'))
          : h('span', {}, tf('Doira ichidagi binolar. 60 balldan past: ${n} ta.', { n: fmt(low) }), ' ', h('span', { class: 'joy-hint' }, tr('Binoni bosing — uning pasporti.'))),
        h('ul', { class: 'joy-norm', id: 'joySk' }, ...SK_DIMS.map((d, i) => { const v = sel ? sel.s[i] : r.mean[i]; return h('li', { class: v >= 100 ? 'ok' : 'warn', 'data-dim': d.id }, h('span', {}, tr(d.name)), h('b', {}, sel ? dTxt(sel, i) : tf('${v} ball', { v })), h('em', {}, sel ? tf('${v} ball', { v }) : norm(i))); })),
        pvRows(sel ? skSel : null),
        sel ? h('button', { type: 'button', class: 'btn btn-sm btn-ghost', id: 'joySkAll', onclick: () => { skSel = null; renderRight(); paint(); } }, tr('Butun hudud')) : '',
        h('span', { class: 'src' }, tr('Masofa — har bino markazidan piyoda tarmogʻi boʻylab eng yaqin obyektgacha. Ball: meʼyor radiusi ichida 100, uch baravar uzoqda 0 (ShNQ 2.07.01-23, 38-jadval; bekat — 382-band). Transport — bekat va metroning yaxshisi. Bu xonadon haqidagi kuzatuv emas — joy bahosi; OSM toʻliq emas.'), ' ', tr('Garaj, ombor va noturar binolar hisobga kirmaydi; oʻrtacha ball — qavat maydoni boʻyicha.'))] : [],
      null, r ? undefined : busySk));
    if (isOwner()) cards[cards.length - 1].append(pvPanel());
  }
  if (isOn('izovist')) cards.push(izCard(L('izovist')));
  if (isOn('oqim')) {
    const F = NM?.flow, v = F && NM ? flowAt(NM.net, F) : null;
    cards.push(card(L('oqim'), tr('model'), v != null ? tr(flowClass(v)) : '—',
      v != null ? [tf('Oqim indeksi ${v} (0–1, hududdagi 95-persentilga nisbatan).', { v: fmt(v, 2) }), h('br'), h('span', { class: 'src' }, tr('Model: piyoda tarmogʻida 800 m gacha eng qisqa yoʻllar; manzillar vazni — bekatlar, metro, savdo va xizmatlar. Haqiqiy sanoq emas — haftaning 2 kunida 15 daqiqalik sanoq bilan tasdiqlang.'))] : [],
      null, v != null ? undefined : busyOf('flow')));
  }
  if (isOn('shovqin')) {
    const g = NM?.noise;
    cards.push(card(L('shovqin'), tr('model'), g ? `≈ ${fmt(noiseAt(g))} dB(A)` : '—',
      g ? [tf('Lden, markazda. Doira ichida: ≥ 65 dB — ${a} %, ≥ 53 dB (JSST tavsiyasi) — ${b} %.', { a: fmt(noiseShare(g, 65) * 100), b: fmt(noiseShare(g, 53) * 100) }), h('br'),
        V('shovqin').st === 'nyc' ? h('ul', { class: 'joy-norm' }, ...([[70, Infinity, '> 70'], [65, 70, '65–70'], [60, 65, '60–65'], [55, 60, '55–60'], [50, 55, '50–55']] as const).map(([a, b, n]) => h('li', {}, h('span', {}, h('i', { style: `display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px;background:${noiseCol(a + 0.1)}` }), `${n} dB`), h('b', {}, `${fmt((noiseShare(g, a) - (b === Infinity ? 0 : noiseShare(g, b))) * 100)} %`), h('em', {}, tr('doiraning'))))) : '',
        h('span', { class: 'src' }, tr('Model: yoʻl toifasidan manba darajasi, chiziqli tarqalish (3 dB / ikki baravar). Binolar toʻsiqligi, tezlik va oqim hisobga olinmagan. JSST: Environmental Noise Guidelines for the European Region (2018), yoʻl transporti Lden 53 dB.'))] : [],
      null, g ? undefined : busyOf('noise')));
  }
  if (isOn('issiqlik')) {
    const g = D.lst.v, st = g ? lstStats(g, S.r) : null, sg = (v: number) => `${v >= 0 ? '+' : '−'}${fmt(Math.abs(v), 1)}`;
    const ls = g?.src === 'landsat';
    cards.push(card(L('issiqlik'), ls ? 'USGS Landsat' : 'NASA GIBS', st && !Number.isNaN(st.inside) ? `≈ ${fmt(st.inside, 1)} °C` : '—',
      g && st ? [ls ? tf('Yer yuzasi harorati (LST), ${y} yil iyun–avgust medianasi, kunduzi ≈ 10:40 — ${k} ta bulutsiz kun (Landsat 8/9).', { y: g.year, k: g.used })
        : tf('Yer yuzasi harorati (LST), ${y} yil iyul–avgust, kunduzi ≈ 10:30 — ${k} ta 8 kunlik kompozit oʻrtachasi.', { y: g.year, k: g.used }), h('br'),
        Number.isNaN(st.delta) ? '' : tf('Atrofdagi 6 km oʻrtachasidan farq: ${d} °C', { d: sg(st.delta) }), h('br'),
        ls && (g.years?.length ?? 0) > 1 ? h('label', { class: 'joy-year' }, h('span', { class: 't-small' }, tr('Yil')),
          h('select', { 'aria-label': tr('Yil'), onchange: (e: Event) => { const y = Number((e.target as HTMLSelectElement).value); S.ly = y === g.years![g.years!.length - 1] ? undefined : y; save(); D.lst = { st: 'idle' }; heatKey = ''; ensure(); } },
            ...[...g.years!].reverse().map(y => h('option', { value: String(y), selected: y === g.year }, String(y))))) : '',
        h('span', { class: 'src' }, ls ? tr('USGS Landsat 8/9 Collection 2, ST_B10 (piksel 100 m). Havo harorati emas — sirt harorati; 100 m piksel — mahalla va kvartal darajasi, alohida bino emas.')
          : tr('NASA GIBS · MODIS Terra MOD11A2 (1 km). Havo harorati emas — sirt harorati; 1 km piksel — mahalla darajasi, alohida bino emas.'))] : [],
      null, D.lst));
  }
  if (isOn('quyosh')) {
    const [m, d, dn] = sunDay(), hr = sunHour(), sp = sunPosition(localToUtcAt(2026, m, d, hr, S.c[1], S.c[0]), S.c[1], S.c[0]);
    const hs = SM?.hours ? sunStats(SM.pts, SM.hours) : null, hh = (v: number) => `${String(Math.floor(v)).padStart(2, '0')}:${v % 1 ? '30' : '00'}`;
    const busySun: Ld<unknown> = axMsg && !axBusy && !axBundle ? { st: 'err', err: axMsg } : { st: 'load' };
    const el = card(L('quyosh'), tr('OSM binolar'), hs ? tf('${h} soat', { h: fmt(hs.at, 1) }) : '—',
      hs ? [tf('Markazdagi nuqtada quyosh — ${d} kuni. Doira ichidagi ochiq hudud: oʻrtacha ${m} soat; ≥ 3 soat — ${a} %.', { d: tr(dn), m: fmt(hs.mean, 1), a: fmt(hs.ge3 * 100) }), h('br'),
        m === 3 ? h('span', {}, tf('SanQvaN 0102-25, 95-band (22.03–22.09: uy atrofidagi hududda kamida 0,5 — 1 soat uzluksiz): ≥ 1 soat — ${a} %, ≥ 0,5 soat — ${b} %.', { a: fmt(hs.ge1 * 100), b: fmt(hs.ge05 * 100) }), h('br')) :'',
        sp.alt > 0 ? tf('Soat ${t}: quyosh balandligi ${a}°, azimut ${z}° — soyalar xaritada.', { t: hh(hr), a: fmt(sp.alt), z: fmt(sp.az) }) : tf('Soat ${t}: quyosh ufqdan past.', { t: hh(hr) }), h('br'),
        h('span', { class: 'src' }, tr('Binolar — OSM (balandlik: height / qavatlar / taxmin). Relyef va daraxtlar hisobga olinmagan. Hisob Master rejadagi insolyatsiya bilan bir xil (20 daqiqa qadam).'))] : [],
      null, hs ? undefined : busySun);
    el.querySelector('header')!.after(h('div', { class: 'joy-sunctl' },
      h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Kun') }, ...SUN_DAYS_MAP.map(([, , n], i) => h('button', { type: 'button', 'aria-pressed': sdIdx() === i, onclick: () => { S.sd = i; save(); renderRight(); paint(); computeSun(); } }, tr(n)))),
      h('div', { class: 'joy-step', role: 'group', 'aria-label': tr('Soat') },
        h('button', { type: 'button', class: 'btn btn-sm', 'aria-label': tr('Oldingi soat'), onclick: () => { S.sh = Math.max(5, hr - 0.5); save(); renderRight(); paint(); } }, '‹'),
        h('b', { class: 'mono', id: 'sunHour' }, hh(hr)),
        h('button', { type: 'button', class: 'btn btn-sm', 'aria-label': tr('Keyingi soat'), onclick: () => { S.sh = Math.min(20, hr + 0.5); save(); renderRight(); paint(); } }, '›'))));
    cards.push(el);
  }
  // 6B: oʻngda bitta karta — faol qatlam; qolgan yoqilganlari — yorliqlar (barchasi DOMda, yashirin)
  const order = cards.map(c => c.dataset.card as LayerId);
  const a = actId(), ai = cards.findIndex(c => c.dataset.card === (a === 'nishab' ? 'relyef' : a));
  if (ai > 0) cards.unshift(cards.splice(ai, 1)[0]);
  if (ai >= 0) { cards[0].classList.add('focus'); const vp = a ? viewPanel(a, view(S.v, a), viewOpen, { toggle: () => { viewOpen = !viewOpen; try { localStorage.setItem('joy-view-open', viewOpen ? '1' : '0'); } catch { /* */ } renderRight(); }, set: (pp, live) => setView(a, pp, live) }) : null; if (vp) cards[0].querySelector('header')!.after(vp); }
  cards.forEach((c, i) => { c.hidden = i > 0; });
  const shown = cards[0]?.dataset.card;
  const stOf = (id: LayerId) => cards.find(c => c.dataset.card === id)?.dataset.st ?? 'ok';
  const tabs = cards.length > 1 ? h('div', { class: 'joy-tabs', role: 'tablist', 'aria-label': tr('Qatlamlar') }, ...order.map(id => { const st = stOf(id); return h('button', { type: 'button', role: 'tab', 'data-tab': id, 'data-st': st, title: st === 'load' ? tr('Yuklanmoqda…') : st === 'err' ? tr('Yuklanmadi') : null, 'aria-selected': id === shown, style: `--lc:${L(id).color}`, onclick: () => setAct(id === 'relyef' && !isOn('relyef') ? 'nishab' : id) }, h('i'), tr(L(id).name)); })) : null;
  right.replaceChildren(...(tabs ? [tabs] : []), ...cards);
  right.hidden = !cards.length;
  albSync?.();   // albom oynasi ochiq boʻlsa — qatlamlar holati yangilanadi
}
/** Skaner kartasida: shaxsiy maʼlumot — tanlangan bino yoki hudud jami (faqat egasi) */
function pvRows(i: number | null): Node | string {
  const a = pvAttach(); if (!a) return '';
  const chip = (l: number) => h('span', { class: 'chip', title: pvSource(l) }, tr('Siz yuklagan'));
  if (i == null) {
    let kv = 0, n = 0; const seen = new Set<unknown>(); a.forEach(x => { if (x?.f.p.xonadon) { kv += x.f.p.xonadon * x.share; if (!seen.has(x.f)) { seen.add(x.f); n++; } } });
    if (!n) return '';
    return h('div', { class: 'joy-pv', id: 'joyPvSum' }, h('span', {}, tf('Koʻp kvartirali uylar: ${n} ta, ${k} xonadon, aholi ≈ ${p} kishi (× ${h}).', { n: fmt(n), k: fmt(kv), p: fmt(kv * HH), h: fmt(HH, 2) })), ' ', chip(a.find(x => x?.f.p.xonadon)!.f.l));
  }
  const x = a[i]; if (!x) return h('div', { class: 'joy-pv t-small' }, tr('Bu bino yuklangan maʼlumotingizda topilmadi.'));
  const p = x.f.p, kv = p.xonadon ? p.xonadon * x.share : null;
  const row = (k: string, v: string | number | undefined | null) => (v == null || v === '' ? null : h('li', {}, h('span', {}, tr(k)), h('b', {}, String(v)), h('em', {})));
  return h('div', { class: 'joy-pv', id: 'joyPv' }, h('div', { class: 'glabel' }, tr('Sizning maʼlumotingiz'), ' ', chip(x.f.l)),
    h('ul', { class: 'joy-norm' }, ...[row('Qavatlar', p.qavat), row('Xonadonlar', kv != null ? (Math.abs(x.share - 1) > 0.02 ? `~${fmt(kv)} / ${fmt(p.xonadon!)}` : fmt(kv)) : null), row('Aholi (taxm.)', kv != null ? `≈ ${fmt(kv * HH)}` : null),
      row('Qurilgan yili', p.yil ? `${p.yil} (${new Date().getFullYear() - p.yil} ${tr('yil')})` : null), row('Devor', p.devor), row('Manzil', p.manzil)].filter(Boolean) as HTMLElement[]),
    h('span', { class: 'src' }, tf('Manba: ${s}. Faqat sizga koʻrinadi.', { s: pvSource(x.f.l) })));
}
/** Egasi: shaxsiy qatlamlar roʻyxati va yuklash (GeoJSON, WGS84) */
function pvPanel(): HTMLElement {
  const src = h('input', { class: 'input', id: 'joyPvSrc', placeholder: tr('Manba nomi, masalan: Toshkent sh. GIS, 2023'), value: pvSrc, 'aria-label': tr('Manba nomi') }) as HTMLInputElement;
  src.addEventListener('input', () => { pvSrc = src.value; });
  return h('details', { class: 'joy-pvp', id: 'joyPvPanel', open: !!pvMsg },
    h('summary', {}, tr('Mening maʼlumotim'), PV?.st === 'ok' && PV.d?.features.length ? h('span', { class: 't-small' }, ` · ${tf('hududda ${n} ta', { n: fmt(PV.d.features.length) })}`) : ''),
    h('div', { class: 't-small' }, tr('GeoJSON (WGS84): qavat, xonadon, qurilgan yil, devor, manzil. Boshqa ustunlar yuklanmaydi. Maʼlumot faqat sizga koʻrinadi.')),
    ...(pvLayers ?? []).map(l => h('div', { class: 'row joy-pvl', 'data-layer': l.id }, h('span', {}, h('b', {}, l.name), h('span', { class: 't-small' }, ` · ${l.source} · ${fmt(l.n ?? 0)}`)),
      h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: async () => { if (!confirm(tf('«${n}» qatlami oʻchirilsinmi?', { n: l.name }))) return; await privDelete(l.id).catch(() => {}); pvLayers = null; PV = null; loadPv(); renderRight(); } }, tr('Oʻchirish')))),
    src,
    h('button', { type: 'button', class: 'btn btn-sm', id: 'joyPvUp', onclick: pvUploadPick }, `+ ${tr('Fayl yuklash')}`),
    pvMsg ? h('div', { class: 't-small', id: 'joyPvMsg' }, pvMsg) : '');
}
let repOpen = false;
/** Pastki qator: joy pasporti (manzil, koordinata, radius, uchastka) va «Hisobot» menyusi */
function renderPass(addr: string): void {
  const item = (id: string, name: string, sub: string, on: () => void, title?: string) => h('button', { type: 'button', role: 'menuitem', id, disabled: repBusy, title: title ?? null, onclick: () => { repOpen = false; document.getElementById('repMenu')?.remove(); document.getElementById('repBtn')?.setAttribute('aria-expanded', 'false'); on(); } }, h('b', {}, name), h('span', {}, sub));
  pass.replaceChildren(...[
    h('div', { class: 'pp' }, h('div', { class: 't-small' }, tr('Joy pasporti')), h('h1', { class: 'ttl', title: addr }, addr, h('span', { class: 'r' }, ` · ${S.r} m`))),
    h('span', { class: 'chip mono' }, `${S.c[1].toFixed(5)}, ${S.c[0].toFixed(5)}`),
    h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Radius'), title: tf('${r} m — taxminan ${m} daqiqa piyoda (toʻgʻri chiziqda). Xaritani bosib boshqa nuqtani tanlang.', { r: S.r, m: walkMin(S.r) }) }, ...RADII.map(r => h('button', { type: 'button', 'aria-pressed': r === S.r, onclick: () => void askRadius(r), ...(r > R_FREE ? { title: tr('3 km — haftalik bepul ogʻir hisob yoki 3 tanga (har yangi nuqta uchun bir marta)') } : {}) }, rLabel(r)))),
    S.site ? h('div', { class: 'chip site' }, tf('Uchastka: ${a} ga', { a: fmt(ringArea(S.site) / 10000, 2) })) : null,
    h('div', { class: 'joy-repw' },
      h('button', { type: 'button', class: 'btn btn-sm btn-primary', id: 'repBtn', 'aria-haspopup': 'menu', 'aria-expanded': repOpen, disabled: repBusy, onclick: () => { repOpen = !repOpen; renderRight(); } }, ic(ICON.doc), tr('Hisobot'), ic(ICON.chev)),
      repOpen ? h('div', { class: 'joy-menu up', role: 'menu', id: 'repMenu' },
        ((c = coinLabel('PDF', 'joy.passport.all')) => item('repPdf', c.text, tr('Hisobot (A3)'), () => void report('pdf'), c.title ?? undefined))(),   // E3: barcha varaqlar
        ((c = coinLabel('SVG', 'joy.passport')) => item('repSvg', c.text, tr('Illustrator uchun qatlamli SVG'), () => void report('svg'), c.title ?? undefined))(),
        item('repChz', tr('Chizmadonga'), tr('Hisobot (A3)'), () => void report('chz')),
        item('albOpen', tr('Albom, hisobot va plakat'), 'PDF · Chizmadon', () => albomDialog())) : null),
  ].filter((x): x is NonNullable<typeof x> => !!x));
}
function retry(id: LayerId): void {
  if (id === 'relyef' || id === 'nishab') D.ter = { st: 'idle' };
  if (id === 'xizmat') D.poi = { st: 'idle' };
  if (id === 'raqobat') D.comp = { st: 'idle' };
  if (id === 'boshreja') D.gp = { st: 'idle' };
  if (id === 'uchastka') D.kd = { st: 'idle' };
  if (id === 'shamol') D.wind = { st: 'idle' };
  if (id === 'issiqlik') D.lst = { st: 'idle' };
  if (id === 'narx') D.narx = { st: 'idle' };
  if (id === 'uylar') { if (KAD.st === 'err') KAD = { st: 'idle' }; if (POP.st === 'err') POP = { st: 'idle' }; }
  if (id === 'skaner') skErr = null;
  // binolar (kontekst) yuklanmagan boʻlsa — skaner, yuza, quyosh, koʻrinadigan joy uchun qayta soʻrov
  if (/^(skaner|yuza|quyosh|izovist)$/.test(id) && !axBundle && !axBusy) { axMsg = ''; void needCtx(); }   // 01.12: «Qayta urinish» bu kartada hech narsa qilmasdi
  if (id === 'piyoda' || id === 'oqim' || id === 'shovqin') { if (D.poi.st === 'err') D.poi = { st: 'idle' }; else if (NM?.err) NM.err[id === 'piyoda' ? 'reach' : id === 'oqim' ? 'flow' : 'noise'] = undefined; }
  ensure();
}

/* ---------------- soʻrov qatori va fon ---------------- */
function renderAsk(): void {
  ask.hidden = true;   // «Tez orada» — server ishga tushgach qaytadi (6B2: pastki qator pasportga berildi)
  ask.replaceChildren(ic(ICON.spark),
    h('input', { class: 'q', type: 'text', disabled: true, placeholder: tr('Bu yerda qahvaxona ochsam boʻladimi?'), 'aria-label': tr('Joy haqida savol') }),
    h('em', { class: 'soon' }, tr('Tez orada')),
    h('button', { type: 'button', class: 'btn btn-primary btn-sm', disabled: true, title: tr('Server ishga tushgach') }, tr('Soʻrash')));
}
function renderBase(): void {
  const P = PALETTES[palKey()];
  baseSw.replaceChildren(h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Fon xarita') },
    ...([['stil', 'Xarita'], ['sat', 'Sunʼiy yoʻldosh']] as const).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': S.base === k, onclick: () => { S.base = k; save(); renderBase(); restyle(); } }, tr(n)))),
    h('button', { type: 'button', class: 'joy-palbtn', id: 'palBtn', 'aria-expanded': palOpen, title: tr('Xarita uslubi'), onclick: () => { palOpen = !palOpen; renderBase(); } }, h('i', { style: `background:linear-gradient(135deg, ${P.bg} 0 45%, ${P.bld} 45% 70%, ${P.water} 70%)` }), tr(P.n), ic(ICON.chev)),
    ...(palOpen ? [palMenu(() => { palOpen = false; S.base = 'stil'; save(); renderBase(); restyle(); }, true)] : []));
}

/* ---------------- maʼlumot yuklash ---------------- */
/** Radius tugmasi: 3 km — avval ruxsat (bepul hisob / tanga) */
async function askRadius(r: number): Promise<void> { if (r > R_FREE && !(await bigOk(S.c))) return; setRadius(r); }
function setRadius(r: number): void { S.r = r; save(); if (D.poi.v && (joyRoadR(r) > D.poi.v.radius || D.poi.v.pErr)) D.poi = { st: 'idle' }; D.comp = { st: 'idle' }; D.ter = { st: 'idle' }; D.gp = { st: 'idle' }; D.kd = { st: 'idle' }; rjSel = null; renderRight(); paint(); frame(600); ensure(); if (mode === 'axo') void enterAxo(); }
/** Doirani panellar orasidagi boʻsh joyga sigʻdirish */
function frame(duration = 0): void {
  if (!map) return;
  const r = circleRing(S.c, S.r * 1.08, 32), xs = r.map(p => p[0]), ys = r.map(p => p[1]);
  const pad = { top: document.documentElement.classList.contains('top-ah') ? 24 : 84, bottom: 92, left: left.offsetWidth + 36, right: right.offsetWidth + 36 };
  try { map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: pad, duration, maxZoom: 17 }); } catch { /* juda tor oyna */ }
}
function pick(c: LngLat, fly = false): void {
  // 25.11: 3 km radiusda yangi nuqta — avval 2 km da ochiladi, toʻlov tasdiqlansa 3 km ga qaytadi
  const want = S.r > R_FREE && !bigPaid(c) ? S.r : 0; if (want) S.r = R_FREE;
  if (want) void bigOk(c).then(ok => { if (ok && S.c === c) setRadius(want); });
  S.c = c; save(); seq++;
  D.addr = { st: 'idle' }; D.ter = { st: 'idle' }; D.poi = { st: 'idle' }; D.comp = { st: 'idle' }; D.wind = { st: 'idle' }; D.lst = { st: 'idle' }; D.gp = { st: 'idle' }; D.kd = { st: 'idle' }; rjSel = null; NM = null; SM = null;
  if (S.iz) S.iz = { ...S.iz, p: undefined, route: undefined }; WK = null; izD = 0; izStop();
  renderLeft(); renderRight(); paint();
  if (fly) frame(900);
  ensure();
  if (mode === 'axo') void enterAxo();
}
/** 24.11: har maʼlumot turi uchun oxirgi soʻrov raqami. Avval faqat seq (nuqta) tekshirilardi: radius, raqobat toifasi yoki issiqlik yili
 *  almashtirilganda kechikkan eski javob (Overpass 25–30 s) yangisini bosib yozardi — «Dorixona» kartasida qahvaxonalar soni. */
const runN: Partial<Record<keyof typeof D, number>> = {};
function run<T>(k: keyof typeof D, job: () => Promise<T>): void {
  const my = seq, id = runN[k] = (runN[k] ?? 0) + 1; (D[k] as Ld<T>) = { st: 'load' };
  job().then(v => { if (my !== seq || id !== runN[k]) return; (D[k] as Ld<T>) = { st: 'ok', v }; if (k === 'poi') computeNet(); renderRight(); paint(); if (mode === 'axo' && k !== 'ter') { if (k === 'addr') renderAxo(); else axBuild(); } })
    .catch(e => { if (my !== seq || id !== runN[k]) return; (D[k] as Ld<T>) = { st: 'err', err: (e as Error).message || String(e) }; renderRight(); });
}
let cmap: Promise<Map<number, number>> | null = null;
async function getTile(date: string, z: number, x: number, y: number): Promise<Px | null> {
  const r = await fetch(lstTile(date, z, x, y)); if (!r.ok) return null;
  const bm = await createImageBitmap(await r.blob()), cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height;
  const g = cv.getContext('2d', { willReadFrequently: true })!; g.drawImage(bm, 0, 0);
  return { w: bm.width, h: bm.height, data: g.getImageData(0, 0, bm.width, bm.height).data };
}
async function lstJob(c: LngLat): Promise<LstGrid> {
  // Landsat (100 m, oldindan hisoblangan) — qamrov boʻlsa; aks holda MODIS (1 km)
  const gl = await loadLstLandsat(c, 6000, 100, fetch.bind(globalThis), undefined, undefined, S.ly).catch(() => null);
  if (gl) return gl;
  cmap ??= fetch(LST_CMAP).then(r => { if (!r.ok) throw new Error(`GIBS ${r.status}`); return r.text(); }).then(parseCmap).catch(e => { cmap = null; throw e; });
  const g: LstGrid = { ...(await loadLst(c, 6000, 250, await cmap, getTile)), src: 'modis', px: 1000 };
  if (!g.used) throw new Error(tr('sunʼiy yoʻldosh maʼlumoti yoʻq'));
  return g;
}
function ensure(): void {
  const c = S.c, r = S.r;
  if (D.addr.st === 'idle') run('addr', () => reverse(c));
  if ((isOn('relyef') || isOn('nishab')) && D.ter.st === 'idle') run('ter', async () => {
    const R = Math.max(r, 500) + 100, g = await loadTerrain(c, R, bboxAround(c, R * 1.1), fetch.bind(globalThis), 10);
    if (!g) throw new Error(tr('relyef plitkalari ochilmadi')); return { g, s: terrainStats(g, r) };
  });
  if ((isOn('xizmat') || isOn('piyoda') || isOn('skaner') || isOn('oqim') || isOn('shovqin')) && D.poi.st === 'idle') run('poi', () => ctx.loadJoyPoi(c, S.r));
  if ((isOn('skaner') || isOn('oqim') || isOn('izovist')) && axBundle?.key !== `${c.join()}|${r + 100}`) void needCtx();   // oqim: binolar — boshlangʻich nuqta vazni; izovist — toʻsiqlar
  loadPv();
  computeNet();
  if (isOn('issiqlik') && D.lst.st === 'idle') run('lst', () => lstJob(c));
  // 17.12: bosh reja — butun doira; uchastkalar — markazdan RJ_KD_R gacha (katta radiusda oʻn minglab uchastka)
  if (isOn('boshreja') && D.gp.st === 'idle') run('gp', () => fetchGenplan(bboxAround(c, r)));
  if (isOn('uchastka') && D.kd.st === 'idle') run('kd', () => fetchKadastr(bboxAround(c, Math.min(r, RJ_KD_R))));
  // uy narxlari — butun shahar uchun bitta fayl (nuqtaga bogʻliq emas, seq bilan bekor qilinmaydi)
  if (isOn('uylar') && inTash(S.c)) loadKad();
  if (isOn('uylar') || isOn('oqim')) loadPop();
  if (isOn('narx') && D.narx.st === 'idle') { D.narx = { st: 'load' }; loadNarx().then(v => { D.narx = { st: 'ok', v }; renderRight(); paint(); }, e => { D.narx = { st: 'err', err: (e as Error).message || String(e) }; renderRight(); }); }
  if (isOn('yuza') && axBundle?.key !== `${c.join()}|${r + 100}`) void needCtx();
  if (isOn('quyosh')) { if (axBundle?.key === `${c.join()}|${r + 100}`) computeSun(); else void needCtx(); }
  if (isOn('raqobat') && D.comp.st === 'idle') run('comp', async () => {
    const cat = CATS.find(x => x.id === S.cat) ?? CATS[0], key = `joy-comp:${cat.id}:${c[0].toFixed(4)},${c[1].toFixed(4)}:${r}`;
    const hit = memo.get(key); if (hit) return hit;
    const j = await overpass(catQuery(cat, c, Math.max(r * 2, 1000)), fetch.bind(globalThis), () => {});
    const v = parseComp(j as never, c); memo.set(key, v); return v;
  });
  if (isOn('shamol') && D.wind.st === 'idle') run('wind', async () => {
    if (!climate) { const res = await fetch('./climate/uz_climate.json'); if (!res.ok) throw new Error(`${res.status}`); climate = await res.json() as Climate; }
    // 34-band: yaqin EPW stansiyasi boʻlmasa — ERA5 (server orqali); navbatda boʻlsa 20 s dan keyin qayta
    const a = await windAt(climate, c[0], c[1]);
    if (a.kind === 'ok') return { w: windSummary(a.s), name: a.src !== 'epw' ? a.s.name : a.s.name.replace(/\./g, ' '), km: a.km, bins: climate.bins, far: false, src: a.src };
    if (a.kind === 'pending') { const k0 = c.join(); setTimeout(() => { if (S.c.join() === k0 && D.wind.v?.pending) { D.wind = { st: 'idle' }; ensure(); } }, 20_000); }
    const { s, km } = nearestStation(climate, c[0], c[1]);
    return { w: windSummary(s), name: s.name.replace(/\./g, ' '), km, bins: climate.bins, far: true, src: 'epw' as const, pending: a.kind === 'pending' ? a.src : undefined };
  });
}
/** Shamol — faqat yaqin stansiya boʻlsa (aks holda xaritada ham, aksonometriyada ham koʻrsatilmaydi) */
const windV = () => (D.wind.v && !D.wind.v.far ? D.wind.v : undefined);
const memo = new Map<string, Comp[]>();
let revCity: { c: string; v: string } | null = null;
async function reverse(c: LngLat): Promise<string> {
  const u = new URL('https://nominatim.openstreetmap.org/reverse');
  u.search = new URLSearchParams({ lat: String(c[1]), lon: String(c[0]), format: 'jsonv2', zoom: '18', 'accept-language': getLang() === 'uz' ? 'uz,en,ru' : `${getLang()},en` }   /* 22.11: interfeys tili; oʻzbekchada nom yoʻq boʻlsa — lotin (en), kirill emas */).toString();
  const r = await fetch(u.toString()); if (!r.ok) throw new Error(String(r.status));
  const j = await r.json() as { name?: string; address?: Record<string, string>; display_name?: string };
  const a = j.address ?? {}, road = a.road || a.pedestrian || a.neighbourhood || a.suburb;
  // 25.11 (egasi: Gʻallaorol plakatida «TOSHKENT»): shahar nomi geokoderdan — avval vaqt mintaqasidan olinardi (butun Oʻzbekiston — Asia/Tashkent)
  revCity = { c: c.join(), v: a.city || a.town || a.village || a.municipality || a.hamlet || a.county || a.state_district || '' };
  // 05.12 (sinov 2): pasport nomi «Jinsiz» — eng yaqin OSM obyektining nomi, qayerdaligi noaniq edi: aholi punkti va tuman qoʻshiladi
  const base = road ? `${road}${a.house_number ? `, ${a.house_number}` : ''}` : (j.name || j.display_name?.split(',')[0] || '');
  const where = [a.city || a.town || a.village || a.hamlet || '', a.county || a.city_district || ''].filter((x, i, A) => x && x !== base && A.indexOf(x) === i);
  return base ? [base, ...where].join(', ') : where.length ? where.join(', ') : `${c[1].toFixed(4)}, ${c[0].toFixed(4)}`;
}

/* ---------------- xarita ---------------- */
let map: MLMap | null = null;
let rose: Marker | null = null, rlab: Marker | null = null;
let MK: ((el: HTMLElement) => Marker) | null = null;

/* ---------------- E2 (11.11): foydalanuvchi qoʻshgan obyektlar ---------------- */
const ADD_KINDS: Svc[] = ['mtm', 'maktab', 'poliklinika', 'dorixona', 'bekat', 'metro', 'savdo', 'sport'];
let placing: Svc | null = null, objOpen: string | null = null, objMore = false;
const addMk: Marker[] = [];
/** Xaritada qoʻyishni boshlash (null — bekor qilish) */
function startPlace(k: Svc | null): void {
  placing = k; objOpen = null;
  if (k) toast(tf('Xaritada ${n} joyini bosing · Esc — bekor qilish', { n: tr(svcDef(k).name).toLowerCase() }));
  renderRight(); syncAdded();
}
function placeAdded(c: LngLat): void {
  const o: AddedObj = { id: newId(), kind: placing!, at: c, own: 'xususiy', norm: false };
  S.added = [...(S.added ?? []), o]; placing = null; objOpen = o.id; objMore = false; save();
  if (NM) NM.near = undefined; computeNet(); renderRight(); syncAdded();
}
function updAdded(id: string, p: Partial<AddedObj> | null): void {
  S.added = p ? (S.added ?? []).map(x => x.id === id ? { ...x, ...p } : x) : (S.added ?? []).filter(x => x.id !== id);
  if (!p) objOpen = null;
  save(); if (NM) { NM.near = undefined; NM.reach = undefined; } computeNet(); renderRight(); syncAdded();
}
/** Markerlar: punktir doira + tartib raqami (OSM belgisidan farqli), bosilsa — karta */
let addKey = '';
function syncAdded(): void {
  const key = JSON.stringify([S.added ?? [], objOpen, isOn('xizmat'), isK(), !!map, !!MK]); if (key === addKey && addMk.length === (S.added ?? []).length) { renderObjCard(); return; }
  addKey = key;
  addMk.splice(0).forEach(m => m.remove());
  if (!map || !MK || !isOn('xizmat') || isK()) { renderObjCard(); return; }
  (S.added ?? []).forEach((o, i) => {
    const el = h('button', { type: 'button', class: 'joy-addmk', 'data-obj': o.id, 'aria-pressed': objOpen === o.id, title: `${tr(svcDef(o.kind).name)}${o.name ? ` · ${o.name}` : ''} · ${tr('siz qoʻshgan')}`, style: `--oc:${SVC_COL[o.kind]}`,
      onclick: (e: Event) => { e.stopPropagation(); objOpen = objOpen === o.id ? null : o.id; objMore = false; syncAdded(); } }, String(i + 1));
    addMk.push(MK!(el).setLngLat(o.at as [number, number]).addTo(map!));
  });
  renderObjCard();
}
const objCard = h('div', { class: 'joy-objcard', role: 'dialog', 'aria-label': tr('Qoʻshilgan obyekt'), hidden: true });
function renderObjCard(): void {
  const o = (S.added ?? []).find(x => x.id === objOpen), i = (S.added ?? []).findIndex(x => x.id === objOpen);
  objCard.hidden = !o; if (!o) { objCard.replaceChildren(); return; }
  if (!objCard.isConnected) document.body.append(objCard);
  const nameIn = h('input', { class: 'input', id: 'objName', 'aria-label': tr('Nomi'), placeholder: tr('masalan, Quyoshcha bogʻchasi'), value: o.name ?? '' }) as HTMLInputElement;
  nameIn.onchange = () => updAdded(o.id, { name: nameIn.value.trim() || undefined });
  const capIn = h('input', { class: 'input mono', id: 'objCap', type: 'number', min: 0, step: 10, 'aria-label': tr('Sigʻim'), placeholder: tr('ixtiyoriy'), value: o.cap ?? '' }) as HTMLInputElement;
  capIn.onchange = () => { const v = Number(capIn.value); updAdded(o.id, { cap: v > 0 ? Math.round(v) : undefined }); };
  objCard.replaceChildren(
    h('div', { class: 'oh' }, h('span', { class: 'joy-addmk sm', style: `--oc:${SVC_COL[o.kind]}` }, String(i + 1)), h('b', {}, tr('Qoʻshilgan obyekt')), h('span', { class: 't-small' }, tr('siz qoʻshgan')),
      h('button', { type: 'button', class: 'btn btn-sm btn-ghost icon-btn', 'aria-label': tr('Yopish'), onclick: () => { objOpen = null; syncAdded(); } }, '×')),
    h('label', { class: 'fl' }, tr('Turi'), dropdown({ id: 'objKind', 'aria-label': tr('Turi'), onchange: v => updAdded(o.id, { kind: v as Svc }) }, ADD_KINDS.map(k => ({ value: k, label: tr(svcDef(k).name), selected: k === o.kind })))),
    h('label', { class: 'fl' }, tr('Nomi'), nameIn),
    h('div', { class: 'fl' }, h('span', {}, tr('Egalik')), seg<Own>([{ id: 'davlat', label: tr('Davlat') }, { id: 'xususiy', label: tr('Xususiy') }], o.own ?? 'xususiy', v => updAdded(o.id, { own: v }), { id: 'objOwn', 'aria-label': tr('Egalik') })),
    // egasi: «ortiqcha maʼlumot boʻlmasin» — sigʻim va meʼyoriy hisob yigʻilgan «Qoʻshimcha» ichida
    h('div', { class: 'more' },
      h('button', { type: 'button', class: 'mh', id: 'objMore', 'aria-expanded': objMore, onclick: () => { objMore = !objMore; renderObjCard(); } }, h('span', {}, tr('Qoʻshimcha')), h('span', { class: 't-small' }, tr('sigʻim, hisob')), svgIcon(objMore ? '<path d="M6 9l6 6 6-6"/>' : '<path d="M9 6l6 6-6 6"/>')),
      objMore ? h('div', { class: 'mb' },
        h('label', { class: 'li' }, h('span', {}, tr('Sigʻim')), capIn),
        h('div', { class: 'li' }, h('span', {}, tr('Meʼyoriy hisobga kiritish')), swc({ id: 'objNorm', label: tr('Meʼyoriy hisobga kiritish'), on: !!o.norm, onchange: v => updAdded(o.id, { norm: v }) })),
        h('div', { class: 't-small' }, tr('Oʻchiq boʻlsa, xaritada koʻrinadi, lekin qamrov hisobiga kirmaydi.'))) : ''),
    h('div', { class: 'ft' }, h('button', { type: 'button', class: 'btn btn-sm btn-ghost danger', id: 'objDel', onclick: () => updAdded(o.id, null) }, tr('Oʻchirish')), h('span', { style: 'flex:1' }),
      h('button', { type: 'button', class: 'btn btn-sm btn-primary', onclick: () => { objOpen = null; syncAdded(); } }, tr('Tayyor'))));
}
addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Escape' && (placing || objOpen)) { placing = null; objOpen = null; renderRight(); syncAdded(); } });
streetInit({
  map: () => map,
  rerender: () => { renderLeft(); renderRight(); if (isK()) { const lg = streetLegend(); legend.replaceChildren(...lg); legend.hidden = !lg.length; } },
  fit: b => { try { map?.fitBounds(b, { padding: { top: document.documentElement.classList.contains('top-ah') ? 30 : 90, bottom: (strip.hidden ? 0 : strip.offsetHeight) + 40, left: left.offsetWidth + 40, right: right.offsetWidth + 40 }, duration: 800, maxZoom: 17.5 }); } catch { /* tor oyna */ } },
  marker: el => MK?.(el) ?? null,
});
const fc = (features: unknown[]) => ({ type: 'FeatureCollection', features });
const pt = (c: LngLat, p: Record<string, unknown> = {}) => ({ type: 'Feature', properties: p, geometry: { type: 'Point', coordinates: c } });
/** Palitra: foydalanuvchi tanlovi; tungi rejimda sukut boʻyicha «Grafit» */
function palKey(): string { const p = basePrefs().pal; return isDark() && p === 'arch' ? 'dark' : p; }
function style(): unknown { return mapStyle(S.base, palKey(), basePrefs().labels, basePrefs().custom); }
let palOpen = false;
/** Qoʻlda rang: qaysi element va namunalar (prototip «Joyshunos qatlam uslublari») */
const CUSTOM_T: [CustomKey, string][] = [['bld', 'Binolar'], ['road', 'Koʻchalar'], ['park', 'Yashil'], ['water', 'Suv'], ['bg', 'Fon']];
const SWATCH = ['#ffffff', '#f6f6f5', '#f1efea', '#e9e4da', '#dedad2', '#c9c2b5', '#9a978f', '#5c5a55', '#2a2d32', '#141518', '#0e0f11', '#e2ead8', '#c3d3b4', '#7fa65a', '#cfe1ea', '#8fb6d4', '#24507e', '#f4dcb4', '#e8a317', '#c0643a'];
const SITE_ST: [SiteSt, string][] = [['kontur', 'Kontur'], ['yashil', 'Yashil'], ['shtrix', 'Shtrix'], ['yorug', 'Yorugʻ']];
let customT: CustomKey = 'bld';
/** Fon rangi qoʻlda — xarita uslubi qayta yuklanmaydi (yengil: faqat paint) */
function applyCustom(): void {
  const m = map; if (!m || S.base !== 'stil') return;
  const p = { ...PALETTES[palKey()], ...basePrefs().custom }, set = (l: string, k: string, v: string) => { if (m.getLayer(l)) m.setPaintProperty(l, k, v); };
  set('bg', 'background-color', p.bg); set('park', 'fill-color', p.park); set('green', 'fill-color', p.park); set('water', 'fill-color', p.water); set('wway', 'line-color', p.water); set('bld', 'fill-color', p.bld);
  for (const r of ['min', 'ter', 'maj']) { set(`r${r}`, 'line-color', p.road); if (basePrefs().custom.road) set(`r${r}-c`, 'line-color', p.road); }
}
function palMenu(onPick: () => void, more = false): HTMLElement {
  const cur = palKey();
  const list = h('div', { class: 'joy-pal', role: 'listbox', 'aria-label': tr('Xarita uslubi') }, ...Object.entries(PALETTES).map(([k, p]) => h('button', { type: 'button', role: 'option', 'aria-selected': k === cur, 'data-pal': k, title: tr(p.n), onclick: () => { setBasePrefs({ pal: k }); onPick(); } },
    h('i', { style: `background:linear-gradient(135deg, ${p.bg} 0 45%, ${p.bld} 45% 70%, ${p.water} 70%)` }), tr(p.n))));
  if (!more) return list;
  const cu = basePrefs().custom, now = { ...PALETTES[cur], ...cu }[customT];
  list.append(
    h('div', { class: 'joy-pal-sec' }, h('b', {}, tr('Ranglarni qoʻlda')),
      Object.keys(cu).length ? h('button', { type: 'button', class: 'joy-pal-reset', id: 'palReset', onclick: () => { setBasePrefs({ custom: {} }); applyCustom(); renderBase(); } }, tr('Tiklash')) : ''),
    h('div', { class: 'seg sm joy-pal-seg', role: 'group', 'aria-label': tr('Ranglarni qoʻlda') }, ...CUSTOM_T.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': customT === k, 'data-ct': k, onclick: () => { customT = k; renderBase(); } }, tr(n)))),
    h('div', { class: 'joy-sws', role: 'group', 'aria-label': tr('Rang') }, ...SWATCH.map(c => h('button', { type: 'button', class: 'joy-sw', 'data-sw': c, 'aria-pressed': now?.toLowerCase() === c, 'aria-label': c, title: c, style: `background:${c}`, onclick: () => { setBasePrefs({ custom: { ...basePrefs().custom, [customT]: c } }); applyCustom(); renderBase(); } }))),
    h('div', { class: 'joy-pal-sec' }, h('b', {}, tr('Uchastka'))),
    h('div', { class: 'seg sm joy-pal-seg', role: 'group', 'aria-label': tr('Uchastka uslubi') }, ...SITE_ST.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': (S.siteSt ?? 'kontur') === k, 'data-site-st': k, onclick: () => { S.siteSt = k; save(); applySite(); renderBase(); } }, tr(n)))));
  return list;
}
/** Uchastka uslubi: kontur (sukut), yashil dogʻ, shtrix, yorugʻ chegara */
function applySite(): void {
  const m = map; if (!m || !m.getLayer('joy-site')) return;
  const st = S.siteSt ?? 'kontur', set = (l: string, k: string, v: unknown) => { if (m.getLayer(l)) m.setPaintProperty(l, k, v as never); };
  set('joy-site-f', 'fill-color', st === 'yashil' ? '#9fdc7c' : '#d2492f');
  set('joy-site-f', 'fill-opacity', st === 'yashil' ? 0.75 : st === 'shtrix' ? 0 : st === 'yorug' ? 0.22 : 0.12);
  if (m.getLayer('joy-site-h')) m.setLayoutProperty('joy-site-h', 'visibility', st === 'shtrix' ? 'visible' : 'none');
  if (m.getLayer('joy-site-g')) m.setLayoutProperty('joy-site-g', 'visibility', st === 'yorug' ? 'visible' : 'none');
  set('joy-site', 'line-dasharray', st === 'kontur' ? [3, 2] : [1, 0]);
  set('joy-site', 'line-width', st === 'kontur' ? 2 : 2.6);
}
/** Shtrix uchun 12×12 diagonal naqsh */
function hatchImg(): ImageData {
  const n = 12, d = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const on = Math.abs(((x + y) % n) - n / 2) < 1.2, o = (y * n + x) * 4; d[o] = 0xe0; d[o + 1] = 0x46; d[o + 2] = 0x2a; d[o + 3] = on ? 220 : 0; }
  return new ImageData(d, n, n);
}
async function initMap(): Promise<void> {
  await initEsriKey();   // sunʼiy yoʻldosh fonining kaliti (boʻlmasa — kalitsiz zaxira)
  const ml = (await import('maplibre-gl')).default;
  await import('maplibre-gl/dist/maplibre-gl.css');
  map = new ml.Map({ container: mapEl, style: style() as never, center: S.c as [number, number], zoom: S.z ?? 15, attributionControl: { compact: true }, maxPitch: 0, dragRotate: false } as never);
  let framed = false;
  map.on('style.load', () => { addOverlays(); applySite(); paint(); if (!framed) { framed = true; frame(0); } });
  // fon plitkalari ochilmasa (tarmoq/xizmat ishlamasa) — oddiy fon bilan davom etiladi: qatlamlar va hisoblar baribir koʻrinadi
  setTimeout(() => { if (map && !map.getSource('joy-ring')) map.setStyle({ version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': isDark() ? '#1c1e21' : '#f3f1ec' } }] } as never); }, 7000);
  map.on('click', e => { if (catOpen || repOpen) { catOpen = false; repOpen = false; renderRight(); } const c: LngLat = [+e.lngLat.lng.toFixed(6), +e.lngLat.lat.toFixed(6)]; if (placing) { placeAdded(c); return; } if (drawing) drawClick(c, e.point); else if (isK()) streetClick(c); else if (actId() === 'izovist' && izMode() !== 'marshrut' && distM(S.c, c) <= S.r) { S.iz = { ...S.iz, p: c }; save(); renderRight(); paint(); } else if (rjPick(e.point, c)) { renderRight(); paint(); } else if (isOn('skaner') && SK && map!.getLayer('joy-skan-f')) { const f = map!.queryRenderedFeatures(e.point, { layers: ['joy-skan-f'] })[0]; if (f) { skSel = Number(f.properties?.i); renderRight(); paint(); } else pick(c); } else pick(c); });
  map.on('dblclick', e => { if (drawing) { e.preventDefault(); finishDraw(); } else if (isK()) { e.preventDefault(); streetFinish(); } });
  map.on('moveend', () => {
    S.z = +map!.getZoom().toFixed(2); save();
    // koʻcha rejimida koʻcha chizilmagan boʻlsa — joy belgisi xarita markaziga ergashadi
    if (isK()) { const at = placeAt(), tz = placeOf(at[0], at[1]).tz; if (tz !== placeShown) { const old = document.getElementById('joyPlace'); old?.replaceWith(placeChip()); } }
  });
  const roseEl = h('div', { class: 'joy-rose', 'aria-hidden': 'true' }), labEl = h('div', { class: 'joy-rlab' });
  MK = el => new ml.Marker({ element: el });
  rose = new ml.Marker({ element: roseEl }).setLngLat(S.c as [number, number]);
  rlab = new ml.Marker({ element: labEl, anchor: 'left' }).setLngLat(S.c as [number, number]).addTo(map);
  (window as unknown as { joyMap: MLMap }).joyMap = map;
  // tarmoq xatolari (plitka, shrift) — konsolga ogohlantirish; xarita ishlashda davom etadi
  map.on('error', e => { console.warn('MapLibre:', (e as { error?: Error }).error?.message ?? e); });
}
/** Uslub almashtirish: diff:false — aks holda MapLibre «style.load» chiqarmaydi va oʻz qatlamlarimiz (koʻcha chizigʻi, halqa, …) yoʻqolib qoladi */
function restyle(): void { map?.setStyle(style() as never, { diff: false }); }
function addOverlays(): void {
  if (!map) return;
  const m = map, before = m.getLayer('bld') ? 'bld' : undefined;
  m.addSource('joy-dem', { type: 'raster-dem', tiles: [TERRAIN_URL(0, 0, 0).replace('/0/0/0.png', '/{z}/{x}/{y}.png')], encoding: 'terrarium', tileSize: 256, maxzoom: 15 } as never);
  m.addLayer({ id: 'joy-hs', type: 'hillshade', source: 'joy-dem', layout: { visibility: 'none' }, paint: { 'hillshade-exaggeration': 0.55, 'hillshade-shadow-color': isDark() ? '#000000' : '#6b5a48', 'hillshade-highlight-color': '#ffffff' } } as never, before);
  m.addSource('joy-gips', { type: 'image', url: blankPng(), coordinates: [[0, 1], [1, 1], [1, 0], [0, 0]] } as never);
  m.addLayer({ id: 'joy-gips', type: 'raster', source: 'joy-gips', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.7, 'raster-fade-duration': 0 } } as never, before);
  m.addSource('joy-slope', { type: 'image', url: blankPng(), coordinates: [[0, 1], [1, 1], [1, 0], [0, 0]] } as never);
  m.addLayer({ id: 'joy-slope', type: 'raster', source: 'joy-slope', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.8, 'raster-fade-duration': 0, 'raster-resampling': 'linear' } } as never, before);
  // 17.12: «Reja» — bosh reja zonalari (manba rangi), qizil chiziq koridorlari, yer uchastkalari, tanlangan obyekt
  m.addSource('joy-gp', { type: 'geojson', data: fc([]) as never }); m.addSource('joy-kd', { type: 'geojson', data: fc([]) as never }); m.addSource('joy-rjsel', { type: 'geojson', data: fc([]) as never }); gpKey = kdKey = rjSelKey = '';
  // 17.12 (egasi, C varianti): doiradan tashqarisi — faqat xira kontur (p = o); doira ichi — rangli, doira chizigʻida kesilgan (p = i)
  // 17.12 (egasi, saytdagi sinovdan keyin): tashqi kontur fon xaritasi binolari ustida va quyuqroq — aks holda kulrang fonga singib ketadi
  const rjIn = ['==', ['get', 'p'], 'i'], rjOut = ['==', ['get', 'p'], 'o'], rjFaint = { 'line-color': isDark() ? '#aaa49a' : '#7d776e', 'line-width': 0.9, 'line-opacity': RJ_FAINT };
  m.addLayer({ id: 'joy-gp-f', type: 'fill', source: 'joy-gp', filter: ['all', rjIn, ['!', ['get', 'red']]], layout: { visibility: 'none' }, paint: { 'fill-color': ['get', 'col'], 'fill-opacity': 0.55 } } as never, before);
  m.addLayer({ id: 'joy-gp-l', type: 'line', source: 'joy-gp', filter: ['all', rjIn, ['!', ['get', 'red']]], layout: { visibility: 'none' }, paint: { 'line-color': '#ffffff', 'line-width': 0.8, 'line-opacity': 0.9 } } as never, before);
  m.addLayer({ id: 'joy-gp-r', type: 'fill', source: 'joy-gp', filter: ['all', rjIn, ['get', 'red']], layout: { visibility: 'none' }, paint: { 'fill-color': '#e60000', 'fill-opacity': 0.1 } } as never, before);
  m.addLayer({ id: 'joy-kd-f', type: 'fill', source: 'joy-kd', filter: rjIn, layout: { visibility: 'none' }, paint: { 'fill-color': ['get', 'col'], 'fill-opacity': 0.5 } } as never, before);
  m.addLayer({ id: 'joy-kd-l', type: 'line', source: 'joy-kd', filter: rjIn, layout: { visibility: 'none' }, paint: { 'line-color': isDark() ? '#d9d6cf' : '#3c3732', 'line-width': 0.6, 'line-opacity': 0.6 } } as never, before);
  m.addLayer({ id: 'joy-gp-rl', type: 'line', source: 'joy-gp', filter: ['all', rjIn, ['get', 'red']], layout: { visibility: 'none' }, paint: { 'line-color': '#e60000', 'line-width': 1.6 } } as never, before);
  m.addLayer({ id: 'joy-gp-o', type: 'line', source: 'joy-gp', filter: rjOut, layout: { visibility: 'none' }, paint: rjFaint } as never);
  m.addLayer({ id: 'joy-kd-o', type: 'line', source: 'joy-kd', filter: rjOut, layout: { visibility: 'none' }, paint: rjFaint } as never);
  m.addLayer({ id: 'joy-rjsel', type: 'line', source: 'joy-rjsel', layout: { visibility: 'none' }, paint: { 'line-color': '#ff6a00', 'line-width': 3 } } as never);
  // uy narxlari — soti (olti burchakli katakchalar): qimmat — toʻq, arzon — och, maʼlumot yoʻq — oq
  m.addSource('joy-narx', { type: 'geojson', data: fc([]) as never }); narxKey = '';
  m.addLayer({ id: 'joy-narx-f', type: 'fill', source: 'joy-narx', layout: { visibility: 'none' }, paint: { 'fill-color': ['get', 'col'], 'fill-opacity': 0.75 } } as never, before);
  m.addSource('joy-narx-t', { type: 'geojson', data: fc([]) as never });
  m.addLayer({ id: 'joy-narx-t', type: 'symbol', source: 'joy-narx-t', layout: { visibility: 'none', 'text-field': ['get', 't'], 'text-font': ['Noto Sans Regular'], 'text-size': ['case', ['get', 'c0'], 16, 12.5], 'text-allow-overlap': false, 'text-line-height': 1.15 }, paint: { 'text-color': '#f2c14e', 'text-halo-color': '#0e0f16', 'text-halo-width': 1.8 } } as never);
  m.addLayer({ id: 'joy-narx-l', type: 'line', source: 'joy-narx', layout: { visibility: 'none' }, paint: { 'line-color': ['case', ['==', ['get', 'm'], null], '#b9b5ad', '#ffffff'], 'line-width': 0.7, 'line-opacity': 0.8 } } as never, before);
  for (const id of ['joy-ring', 'joy-poi', 'joy-comp', 'joy-c', 'joy-draw', 'joy-site', 'joy-walk', 'joy-flow', 'joy-cov']) m.addSource(id, { type: 'geojson', data: fc([]) as never });
  kadKey = ''; kadbKey = '';
  for (const id of ['joy-heat', 'joy-sun', 'joy-shadow', 'joy-kad', 'joy-yuza']) m.addSource(id, { type: 'image', url: blankPng(), coordinates: [[0, 1], [1, 1], [1, 0], [0, 0]] } as never);
  m.addSource('joy-kadb', { type: 'geojson', data: fc([]) as never });
  m.addLayer({ id: 'joy-kadb', type: 'fill', source: 'joy-kadb', layout: { visibility: 'none' }, paint: { 'fill-color': ['get', 'col'], 'fill-opacity': 0.9, 'fill-outline-color': '#ffffff' } } as never, before);
  m.addLayer({ id: 'joy-yuza', type: 'raster', source: 'joy-yuza', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.85, 'raster-fade-duration': 0, 'raster-resampling': 'linear' } } as never, before);
  m.addLayer({ id: 'joy-kad', type: 'raster', source: 'joy-kad', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.85, 'raster-fade-duration': 0, 'raster-resampling': 'nearest' } } as never, before);
  m.addLayer({ id: 'joy-heat', type: 'raster', source: 'joy-heat', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.55, 'raster-fade-duration': 0, 'raster-resampling': 'linear' } } as never, before);
  m.addSource('joy-heat-l', { type: 'geojson', data: fc([]) as never });
  m.addLayer({ id: 'joy-heat-l', type: 'symbol', source: 'joy-heat-l', layout: { visibility: 'none', 'text-field': ['get', 't'], 'text-font': ['Noto Sans Regular'], 'text-size': 15, 'text-allow-overlap': true, 'text-anchor': 'center' }, paint: { 'text-color': ['get', 'c'], 'text-halo-color': ['get', 'hc'], 'text-halo-width': 2.2 } } as never);
  m.addLayer({ id: 'joy-sun', type: 'raster', source: 'joy-sun', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.75, 'raster-fade-duration': 0 } } as never, before);
  m.addLayer({ id: 'joy-shadow', type: 'raster', source: 'joy-shadow', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.4, 'raster-fade-duration': 0 } } as never, before);
  heatKey = sunKey = shadowKey = '';
  m.addSource('joy-noise', { type: 'image', url: blankPng(), coordinates: [[0, 1], [1, 1], [1, 0], [0, 0]] } as never);
  m.addLayer({ id: 'joy-noise', type: 'raster', source: 'joy-noise', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.7, 'raster-fade-duration': 0 } } as never, before);
  // koʻrinadigan joy (izovist): koʻrinish poligoni binolar ostida; marshrut, kuzatuvchi va ①② — ustida
  m.addSource('joy-izv', { type: 'image', url: blankPng(), coordinates: [[0, 1], [1, 1], [1, 0], [0, 0]] } as never);
  m.addLayer({ id: 'joy-izv', type: 'raster', source: 'joy-izv', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.85, 'raster-fade-duration': 0, 'raster-resampling': 'linear' } } as never, before);
  vgaKey = '';
  m.addSource('joy-iz', { type: 'geojson', data: fc([]) as never });
  // ①② — alohida manba: shrift yuklanmasa ham koʻrinish poligonlari chiziladi (yozuv xatosi butun manba plitkasini toʻxtatadi)
  m.addSource('joy-izm', { type: 'geojson', data: fc([]) as never });
  m.addLayer({ id: 'joy-iz-t', type: 'fill', source: 'joy-iz', filter: ['==', ['get', 'k'], 'trail'], layout: { visibility: 'none' }, paint: { 'fill-color': IZ_COL, 'fill-opacity': 0.07 } } as never, before);
  m.addLayer({ id: 'joy-iz-f', type: 'fill', source: 'joy-iz', filter: ['==', ['get', 'k'], 'poly'], layout: { visibility: 'none' }, paint: { 'fill-color': IZ_COL, 'fill-opacity': 0.85 } } as never, before);
  // ijtimoiy skaner: binolar umumiy ball (yoki eng zaif yoʻnalish) rangida; tanlangan bino — koʻk kontur
  m.addSource('joy-skan', { type: 'geojson', data: fc([]) as never }); skKey = '';
  m.addLayer({ id: 'joy-skan-f', type: 'fill', source: 'joy-skan', layout: { visibility: 'none' }, paint: { 'fill-color': ['get', 'col'], 'fill-opacity': 0.92 } } as never);
  m.addLayer({ id: 'joy-skan-s', type: 'line', source: 'joy-skan', filter: ['==', ['get', 'i'], -1], layout: { visibility: 'none' }, paint: { 'line-color': '#2a6fb0', 'line-width': 2.5 } } as never);
  // izochiziqlar (relyef — topo, issiqlik — izotermalar, shovqin — izofonlar) va nishab strelkalari
  for (const id of ['joy-topo', 'joy-iso', 'joy-arr', 'joy-wind']) m.addSource(id, { type: 'geojson', data: fc([]) as never });
  m.addSource('joy-windf', { type: 'image', url: blankPng(), coordinates: [[0, 1], [1, 1], [1, 0], [0, 0]] } as never);
  m.addLayer({ id: 'joy-windf', type: 'raster', source: 'joy-windf', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.92, 'raster-fade-duration': 0, 'raster-resampling': 'linear' } } as never);
  m.addLayer({ id: 'joy-wind', type: 'line', source: 'joy-wind', layout: { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': ['get', 'w'], 'line-opacity': ['coalesce', ['get', 'o'], 0.85] } } as never);
  m.addLayer({ id: 'joy-topo', type: 'line', source: 'joy-topo', layout: { visibility: 'none', 'line-join': 'round' }, paint: { 'line-color': isDark() ? '#d8c6aa' : '#6e4f33', 'line-width': ['case', ['get', 'mj'], 1.4, 0.6], 'line-opacity': 0.8 } } as never);
  m.addLayer({ id: 'joy-topo-l', type: 'symbol', source: 'joy-topo', filter: ['get', 'mj'], layout: { visibility: 'none', 'symbol-placement': 'line', 'symbol-spacing': 320, 'text-field': ['get', 'lb'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-keep-upright': true }, paint: { 'text-color': isDark() ? '#e8dcc6' : '#5a3f28', 'text-halo-color': isDark() ? '#16171a' : '#ffffff', 'text-halo-width': 1.6 } } as never);
  m.addLayer({ id: 'joy-iso', type: 'line', source: 'joy-iso', layout: { visibility: 'none', 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': ['case', ['get', 'mj'], 2.4, 1.2], 'line-opacity': 0.9 } } as never);
  if (!m.hasImage('joy-arrow')) { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d')!; g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(16, 28); g.lineTo(16, 8); g.stroke(); g.beginPath(); g.moveTo(16, 3); g.lineTo(23, 12); g.lineTo(9, 12); g.closePath(); g.fill(); m.addImage('joy-arrow', g.getImageData(0, 0, 32, 32), { pixelRatio: 2, sdf: true }); }
  m.addLayer({ id: 'joy-wind-a', type: 'symbol', source: 'joy-wind', filter: ['get', 'h'], layout: { visibility: 'none', 'symbol-placement': 'line', 'symbol-spacing': 260, 'icon-image': 'joy-arrow', 'icon-rotate': 90, 'icon-size': 0.7, 'icon-allow-overlap': true, 'icon-rotation-alignment': 'map' }, paint: { 'icon-color': ['get', 'c'] } } as never);
  m.addLayer({ id: 'joy-arr', type: 'symbol', source: 'joy-arr', layout: { visibility: 'none', 'icon-image': 'joy-arrow', 'icon-rotate': ['get', 'r'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-size': ['get', 's'] }, paint: { 'icon-color': isDark() ? '#f4dcb4' : '#7a3a1c' } } as never);
  m.addLayer({ id: 'joy-walk', type: 'line', source: 'joy-walk', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': ['get', 'w'] } } as never);
  m.addLayer({ id: 'joy-flow', type: 'line', source: 'joy-flow', layout: { 'line-cap': 'round' }, paint: { 'line-color': ['interpolate', ['linear'], ['get', 'f'], 0.1, '#c9d4f5', 0.5, '#6f82e0', 1, '#1f2f9e'], 'line-width': ['interpolate', ['linear'], ['get', 'f'], 0.1, 1, 1, 7], 'line-opacity': 0.9 } } as never);
  if (!m.hasImage('joy-hatch')) m.addImage('joy-hatch', hatchImg());
  m.addLayer({ id: 'joy-site-g', type: 'line', source: 'joy-site', layout: { visibility: 'none' }, paint: { 'line-color': '#ff5a36', 'line-width': 12, 'line-blur': 9, 'line-opacity': 0.7 } });
  m.addLayer({ id: 'joy-site-f', type: 'fill', source: 'joy-site', paint: { 'fill-color': '#d2492f', 'fill-opacity': 0.12 } });
  m.addLayer({ id: 'joy-site-h', type: 'fill', source: 'joy-site', layout: { visibility: 'none' }, paint: { 'fill-pattern': 'joy-hatch' } });
  m.addLayer({ id: 'joy-site', type: 'line', source: 'joy-site', paint: { 'line-color': '#d2492f', 'line-width': 2, 'line-dasharray': [3, 2] } });
  m.addLayer({ id: 'joy-draw-f', type: 'fill', source: 'joy-draw', filter: ['==', '$type', 'Polygon'], paint: { 'fill-color': '#2a6fb0', 'fill-opacity': 0.12 } });
  m.addLayer({ id: 'joy-draw-l', type: 'line', source: 'joy-draw', filter: ['==', '$type', 'LineString'], paint: { 'line-color': '#2a6fb0', 'line-width': 2 } });
  m.addLayer({ id: 'joy-draw-p', type: 'circle', source: 'joy-draw', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 4, 'circle-color': '#fff', 'circle-stroke-color': '#2a6fb0', 'circle-stroke-width': 2 } });
  m.addLayer({ id: 'joy-ring-f', type: 'fill', source: 'joy-ring', paint: { 'fill-color': ACC, 'fill-opacity': 0.05 } });
  m.addLayer({ id: 'joy-ring', type: 'line', source: 'joy-ring', paint: { 'line-color': ACC, 'line-width': 1.6, 'line-dasharray': [3, 2.2] } });
  // xizmatlar qamrovi (meʼyor radiusi, eng yaqini) va raqobatchilar zichligi — uslub tanlansa koʻrinadi
  m.addLayer({ id: 'joy-cov-f', type: 'fill', source: 'joy-cov', layout: { visibility: 'none' }, paint: { 'fill-color': ['get', 'col'], 'fill-opacity': 0.08 } });
  m.addLayer({ id: 'joy-cov-l', type: 'line', source: 'joy-cov', layout: { visibility: 'none' }, paint: { 'line-color': ['get', 'col'], 'line-width': 1.2, 'line-dasharray': [3, 3], 'line-opacity': 0.7 } });
  m.addLayer({ id: 'joy-comp-hm', type: 'heatmap', source: 'joy-comp', layout: { visibility: 'none' }, paint: { 'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 13, 22, 17, 80], 'heatmap-intensity': 1, 'heatmap-opacity': 0.75, 'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(243,227,211,0)', 0.25, '#f3e3d3', 0.6, '#c79a6c', 1, '#7a5a3c'] } });
  // «Pufakchalar» (13.11, kanvas 9b): ijtimoiy obyektlar atrofida toifa rangidagi shaffof pufakcha (~50 m, faqat koʻrinish — meʼyoriy radius emas)
  m.addLayer({ id: 'joy-poi-h', type: 'circle', source: 'joy-poi', filter: ['in', ['get', 'k'], ['literal', ['maktab', 'mtm', 'poliklinika', 'sport']]], layout: { visibility: 'none' }, paint: { 'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 13, 3, 18, 96], 'circle-color': ['get', 'col'], 'circle-opacity': ['case', ['get', 'in'], 0.28, 0.1], 'circle-stroke-width': 0 } } as never);
  m.addLayer({ id: 'joy-poi', type: 'circle', source: 'joy-poi', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 3, 17, 6], 'circle-color': ['get', 'col'], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.5, 'circle-opacity': ['case', ['get', 'in'], 1, 0.35], 'circle-stroke-opacity': ['case', ['get', 'in'], 1, 0.35] } } as never);
  // xizmatlar ikonkalari: rangli doira + oq piktogramma (canvas → rasm)
  for (const k of SVC_KINDS) if (!m.hasImage(`svc-${k}`)) m.addImage(`svc-${k}`, svcIcon(k), { pixelRatio: 2 });
  m.addLayer({ id: 'joy-poi-i', type: 'symbol', source: 'joy-poi', layout: { visibility: 'none', 'icon-image': ['concat', 'svc-', ['get', 'k']], 'icon-size': ['interpolate', ['linear'], ['zoom'], 13, 0.6, 16, 1], 'icon-allow-overlap': true }, paint: { 'icon-opacity': ['case', ['get', 'in'], 1, 0.45] } } as never);
  m.addLayer({ id: 'joy-comp', type: 'circle', source: 'joy-comp', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 4, 17, 8], 'circle-color': '#7a5a3c', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2, 'circle-opacity': ['case', ['get', 'in'], 1, 0.4] } } as never);
  for (const ct of CATS) if (!m.hasImage(`comp-${ct.id}`)) m.addImage(`comp-${ct.id}`, compIcon(ct.id), { pixelRatio: 2 });
  m.addLayer({ id: 'joy-comp-i', type: 'symbol', source: 'joy-comp', layout: { visibility: 'none', 'icon-image': `comp-${S.cat}`, 'icon-size': ['interpolate', ['linear'], ['zoom'], 13, 0.6, 16, 1], 'icon-allow-overlap': true }, paint: { 'icon-opacity': ['case', ['get', 'in'], 1, 0.45] } } as never);
  m.addLayer({ id: 'joy-c-h', type: 'circle', source: 'joy-c', paint: { 'circle-radius': 18, 'circle-color': ACC, 'circle-opacity': 0.16 } });
  m.addLayer({ id: 'joy-c', type: 'circle', source: 'joy-c', paint: { 'circle-radius': 8, 'circle-color': ACC, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2.5 } });
  m.addLayer({ id: 'joy-iz-l', type: 'line', source: 'joy-iz', filter: ['==', ['get', 'k'], 'route'], layout: { visibility: 'none', 'line-cap': 'round' }, paint: { 'line-color': '#e3242b', 'line-width': 1.8, 'line-dasharray': [2, 2] } } as never);
  m.addLayer({ id: 'joy-iz-p', type: 'circle', source: 'joy-iz', filter: ['==', ['get', 'k'], 'obs'], layout: { visibility: 'none' }, paint: { 'circle-radius': 6, 'circle-color': '#e3242b', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 } } as never);
  m.addLayer({ id: 'joy-iz-m', type: 'circle', source: 'joy-izm', layout: { visibility: 'none' }, paint: { 'circle-radius': 9, 'circle-color': '#ffffff', 'circle-stroke-color': '#141414', 'circle-stroke-width': 1.5 } } as never);
  m.addLayer({ id: 'joy-iz-n', type: 'symbol', source: 'joy-izm', layout: { visibility: 'none', 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-allow-overlap': true }, paint: { 'text-color': '#141414' } } as never);
  izKey = ''; izMkKey = '';
  streetLayers(m);
}
let blank = '';
function blankPng(): string { if (!blank) { const c = document.createElement('canvas'); c.width = c.height = 1; blank = c.toDataURL(); } return blank; }
let slopeKey = '', yuzaKey = '', narxTKey = '', narxKey = '', skKey = '', kadKey = '', kadbKey = '';
const HUD_LAYERS = ['joy-gp-o', 'joy-gp-f', 'joy-gp-l', 'joy-gp-r', 'joy-gp-rl', 'joy-kd-o', 'joy-kd-f', 'joy-kd-l', 'joy-rjsel', 'joy-izv', 'joy-yuza', 'joy-narx-t', 'joy-heat-l', 'joy-iz-t', 'joy-iz-f', 'joy-iz-l', 'joy-iz-p', 'joy-iz-m', 'joy-iz-n', 'joy-kadb', 'joy-kad', 'joy-poi-h', 'joy-windf', 'joy-skan-f', 'joy-skan-s', 'joy-narx-f', 'joy-narx-l', 'joy-poi-i', 'joy-comp-i', 'joy-wind', 'joy-wind-a', 'joy-topo', 'joy-topo-l', 'joy-iso', 'joy-arr', 'joy-ring-f', 'joy-ring', 'joy-c-h', 'joy-c', 'joy-poi', 'joy-comp', 'joy-walk', 'joy-flow', 'joy-hs', 'joy-slope', 'joy-heat', 'joy-sun', 'joy-shadow', 'joy-noise', 'joy-draw-f', 'joy-draw-l', 'joy-draw-p'];
function paint(): void {
  syncAdded();   // E2
  const m = map;
  if (isK()) {
    if (m && m.getSource('joy-ring')) for (const id of HUD_LAYERS) if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', 'none');
    streetPaint(); rose?.remove(); rlab?.remove();
    const lg = streetLegend(); legend.replaceChildren(...lg); legend.hidden = !lg.length;
    return;
  }
  if (m && m.getSource('joy-ring')) { streetHide(m); for (const id of ['joy-ring-f', 'joy-ring', 'joy-c-h', 'joy-c', 'joy-poi', 'joy-comp', 'joy-walk', 'joy-flow', 'joy-draw-f', 'joy-draw-l', 'joy-draw-p']) m.setLayoutProperty(id, 'visibility', 'visible'); if (rlab) rlab.addTo(m); }
  computeSk();
  computeIz();
  paintH();
}
function paintH(): void {
  // 01.12: koʻp qatlam yoqilganda xaritada (va legendada) faqat faol qatlam — isOn shu toʻplamdan oʻqiydi
  const a = actId();
  PAINT = solo() && a ? S.on.filter(id => id === a) : null;
  try { paintLayers(); } finally { PAINT = null; }
}
function paintLayers(): void {
  paintDraw();
  const m = map; if (!m || !m.getSource('joy-ring')) return;
  (m.getSource('joy-ring') as GeoJSONSource).setData({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [circleRing(S.c, S.r)] } } as never);
  (m.getSource('joy-c') as GeoJSONSource).setData(fc([pt(S.c)]) as never);
  m.setLayoutProperty('joy-hs', 'visibility', isOn('relyef') ? 'visible' : 'none');
  // nishab — doira ichida rangli toʻr
  const t = D.ter.v;
  // relyef — gipsometrik rang (balandlik boʻyicha), «Gipsometriya» uslubida
  if (isOn('relyef') && t && V('relyef').st === 'gips') {
    const k = `${t.g.center.join()}|${t.g.radius}|${S.r}|${V('relyef').p}`;
    if (k !== gipsKey) { gipsKey = k; const g = gipsImage(t.g, S.r, VIEW.relyef.pals![V('relyef').p][1]); (m.getSource('joy-gips') as unknown as { updateImage: (o: unknown) => void }).updateImage({ url: g.url, coordinates: g.coords }); }
    m.setLayoutProperty('joy-gips', 'visibility', 'visible');
  } else m.setLayoutProperty('joy-gips', 'visibility', 'none');
  if (isOn('nishab') && t) {
    const k = `${t.g.center.join()}|${t.g.radius}|${S.r}`;
    if (k !== slopeKey) { slopeKey = k; const s = slopeImage(t.g, S.r); (m.getSource('joy-slope') as unknown as { updateImage: (o: unknown) => void }).updateImage({ url: s.url, coordinates: s.coords }); }
    m.setLayoutProperty('joy-slope', 'visibility', 'visible');
  } else m.setLayoutProperty('joy-slope', 'visibility', 'none');
  { const d = D.narx.v, on = isOn('narx') && !!d;
    if (on) { const k = katOf(V('narx').st), key = `${d!.sana}|${k}`; if (key !== narxKey) { narxKey = key; (m.getSource('joy-narx') as GeoJSONSource).setData(narxFC(d!, k) as never); } }
    const pk = on && V('narx').st.split('|')[3] === 'plakat';   // 13.11 (kanvas 7b): tungi plakat — toʻq kataklar, oltin chaqiriqlar
    m.setPaintProperty('joy-narx-f', 'fill-color', pk ? ['get', 'ncol'] : ['get', 'col']);
    m.setPaintProperty('joy-narx-l', 'line-color', pk ? '#3a3c52' : ['case', ['==', ['get', 'm'], null], '#b9b5ad', '#ffffff']);
    if (pk) { const k2 = katOf(V('narx').st), key = `${d!.sana}|${k2}|${S.c.join()}`; if (key !== narxTKey) { narxTKey = key; const cs = narxCallouts(d!, k2, S.c, 3500), dp = narxDp(k2);
      (m.getSource('joy-narx-t') as GeoJSONSource).setData(fc(cs.map((x, i) => ({ type: 'Feature', properties: { c0: i === 0, t: `${fmt(x.m, dp)} ${isIjara(k2) ? '$/m²·oy' : '$/m²'}\n${x.diff == null ? '' : `${x.diff >= 0 ? '+' : '−'}${fmt(Math.abs(x.diff) * 100)} % · `}${tf('${n} eʼlon', { n: x.n })}` }, geometry: { type: 'Point', coordinates: x.at } }))) as never); } }
    m.setLayoutProperty('joy-narx-t', 'visibility', pk ? 'visible' : 'none');
    for (const id of ['joy-narx-f', 'joy-narx-l']) m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); }
  { const on = isOn('skaner') && !!SK, zaif = V('skaner').st === 'zaif';
    if (on) { const key = `${SK!.key}|${zaif}`; if (key !== skKey) { skKey = key; (m.getSource('joy-skan') as GeoJSONSource).setData(fc(SK!.res.b.map((b, i) => ({ type: 'Feature', properties: { i, col: zaif ? (b.s[b.weak] >= 100 ? '#dedbd4' : SK_COL[SK_DIMS[b.weak].id]) : skColor(b.comp) }, geometry: { type: 'Polygon', coordinates: [[...SK!.rings[i], SK!.rings[i][0]]] } }))) as never); } }
    for (const id of ['joy-skan-f', 'joy-skan-s']) m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    m.setFilter('joy-skan-s', ['==', ['get', 'i'], on && skSel != null ? skSel : -1]); }
  paintIz(m);
  const p = isOn('xizmat') ? D.poi.v?.pois ?? [] : [];   // pErr — boʻsh roʻyxat
  (m.getSource('joy-poi') as GeoJSONSource).setData(fc(p.filter(x => SVC_KINDS.includes(x.kind)).map(x => { const d = distM(S.c, x.at); return d > S.r * 2.2 ? null : pt(x.at, { col: SVC_COL[x.kind], in: d <= S.r, k: x.kind }); }).filter(Boolean)) as never);
  const cp = isOn('raqobat') ? D.comp.v ?? [] : [];
  (m.getSource('joy-comp') as GeoJSONSource).setData(fc(cp.map(x => pt(x.at, { in: x.d <= S.r }))) as never);
  { // qamrov: har turdan eng yaqini atrofida meʼyor radiusi (ShNQ 2.07.01-23, 38-jadval) — faqat «Qamrov radiusi» uslubida
    const cov: unknown[] = [];
    if (isOn('xizmat') && V('xizmat').st === 'qamrov') for (const k of SVC_KINDS) { let best: { at: LngLat; d: number } | null = null; for (const x of p) if (x.kind === k) { const d = distM(S.c, x.at); if (!best || d < best.d) best = { at: x.at, d }; } const r = svcDef(k).r; if (best && r && r <= 1000) cov.push({ type: 'Feature', properties: { col: SVC_COL[k] }, geometry: { type: 'Polygon', coordinates: [circleRing(best.at, r, 48)] } }); }
    (m.getSource('joy-cov') as GeoJSONSource).setData(fc(cov) as never);
  }
  // tarmoq modellari
  const nm = NM;
  const wf: unknown[] = [], ff: unknown[] = [];
  if (nm && isOn('piyoda') && nm.reach) {
    const all = nm.pers === 'hammasi', dq = !all && walkMode() === 'daqiqa', nb = all ? PERSONA_ALL.length : dq ? 16 : 3, by: [number, number][][][] = Array.from({ length: nb }, () => []);
    const sp = WALK * (PERSONA[nm.pers ?? 'yosh']?.v ?? 5) / 5, D = nm.reach.D;   // m/daq shu persona uchun
    nm.net.segs.forEach(([a, b], s) => { const k = dq ? (nm.reach!.seg[s] >= 0 ? Math.min(15, Math.floor(Math.max(D[a], D[b]) / sp)) : -1) : nm.reach!.seg[s]; if (k >= 0 && k < nb) for (const part of clipLine([nm.net.xy[a] as [number, number], nm.net.xy[b] as [number, number]], S.r)) by[k].push(part.map(q => nm.fr.toGeo(q) as [number, number])); });   // 13.11: faqat doira ichida
    if (dq) by.forEach((ls, k) => { if (ls.length) wf.push({ type: 'Feature', properties: { b: 0, c: rampColor(WALK_MIN_PAL, k / 15), w: 3.2 }, geometry: { type: 'MultiLineString', coordinates: ls } }); });
    else by.forEach((ls, k) => { if (ls.length) wf.push({ type: 'Feature', properties: all ? { b: k, c: PERSONA_ALL[k].col, w: 3 } : { b: k, c: ['#3f3a9e', '#7b74d6', '#b9b4ef'][k], w: [3.5, 2.6, 2][k] }, geometry: { type: 'MultiLineString', coordinates: ls } }); });
  }
  if (nm && isOn('oqim') && nm.flow) nm.net.segs.forEach(([a, b], s) => { const f = nm.flow![s]; if (f >= 0.1) for (const part of clipLine([nm.net.xy[a] as [number, number], nm.net.xy[b] as [number, number]], S.r)) ff.push({ type: 'Feature', properties: { f }, geometry: { type: 'LineString', coordinates: part.map(q => nm.fr.toGeo(q)) } }); });
  (m.getSource('joy-walk') as GeoJSONSource).setData(fc(wf.reverse()) as never);
  (m.getSource('joy-flow') as GeoJSONSource).setData(fc(ff.sort((x, y) => ((x as { properties: { f: number } }).properties.f - (y as { properties: { f: number } }).properties.f))) as never);
  if (nm && isOn('shovqin') && nm.noise) {
    const vn = V('shovqin'), nyc = vn.st === 'nyc', ok = !nyc || axBundle?.key === `${S.c.join()}|${S.r + 100}`; if (nyc && !ok) void needCtx();
    const k = `${nm.key}|n|${vn.p}|${vn.st}|${ok ? axBundle?.key : '-'}|${isDark()}`; if (k !== noiseKey) { noiseKey = k; const im = nyc ? noiseNycImage(nm.noise, ok) : vn.st === 'nuqta' ? noiseDotImage(nm.noise) : gridImage(nm.noise.v, nm.noise.n, nm.noise.step, nm.noise.R, v => Number.isNaN(v) || (vn.st === '65' && v < 65) ? null : noiseCol(v), 190, nm.noise.R); (m.getSource('joy-noise') as unknown as { updateImage: (o: unknown) => void }).updateImage({ url: im.url, coordinates: im.coords }); }
    m.setLayoutProperty('joy-noise', 'visibility', 'visible');
  } else m.setLayoutProperty('joy-noise', 'visibility', 'none');
  // issiqlik oroli — yozgi LST (6 km doira)
  const upd = (id: string, im: { url: string; coords: [number, number][] }) => (m.getSource(id) as unknown as { updateImage: (o: unknown) => void }).updateImage({ url: im.url, coordinates: im.coords });
  const lg0 = D.lst.v;
  { const ob = isOn('uylar') ? kadOwnerFeats() : null;
    if (ob) { const k = `${S.c.join()}|${S.r}|${V('uylar').st}|${V('uylar').p}|${PV?.key}|${PV?.d?.features.length}`; if (k !== kadbKey) { kadbKey = k; (m.getSource('joy-kadb') as GeoJSONSource).setData(ob.fc as never); } }
    if (m.getLayer('joy-kadb')) m.setLayoutProperty('joy-kadb', 'visibility', ob ? 'visible' : 'none'); }
  { const y = isOn('yuza') ? yuzaNow() : null; if (y) { if (y.key !== yuzaKey) { yuzaKey = y.key; upd('joy-yuza', { url: y.url, coords: y.coords }); } m.setLayoutProperty('joy-yuza', 'visibility', 'visible'); } else if (m.getLayer('joy-yuza')) m.setLayoutProperty('joy-yuza', 'visibility', 'none'); }
  const pwG = isOn('uylar') && !inTash(S.c) && POP.key === popKey() ? POP.v : undefined;
  if (isOn('uylar') && (pwG || (inTash(S.c) && KAD.v))) { const k = `${S.c.join()}|${S.r}|${V('uylar').st}|${V('uylar').p}|${pwG ? POP.key : 'kad'}`; if (k !== kadKey) { kadKey = k; upd('joy-kad', pwG ? popImage(pwG) : kadImage(KAD.v!, V('uylar').st)); } m.setLayoutProperty('joy-kad', 'visibility', 'visible'); }
  else if (m.getLayer('joy-kad')) m.setLayoutProperty('joy-kad', 'visibility', 'none');
  if (isOn('issiqlik') && lg0) { const vh = V('issiqlik'), vec = vh.st === 'binolar' || vh.st === 'kochalar', ok = !vec || axBundle?.key === `${S.c.join()}|${S.r + 100}`;
    if (vec && !ok) void needCtx();
    const k = `${S.c.join()}|${S.r}|${lg0.year}|${lg0.src}|${vh.p}|${vh.k.toFixed(2)}|${vh.st}|${ok ? axBundle?.key : '-'}|${isDark()}`; if (k !== heatKey) { heatKey = k; upd('joy-heat', heatImage(lg0, vh.st, ok)); } m.setLayoutProperty('joy-heat', 'visibility', 'visible'); }
  else m.setLayoutProperty('joy-heat', 'visibility', 'none');
  // 13.11 (haqiqiy maʼlumot): binolarni oʻzi chizadigan uslublarda xarita binolari (bld) ustidan yopib qoʻymasin
  if (m.getLayer('bld')) { const own = (isOn('issiqlik') && !!lg0 && /^(binolar|kochalar)$/.test(V('issiqlik').st)) || isOn('yuza') || (isOn('shovqin') && V('shovqin').st === 'nyc') || (isOn('narx') && V('narx').st.split('|')[3] === 'plakat'); m.setLayoutProperty('bld', 'visibility', own ? 'none' : 'visible'); }
  { const vh = V('issiqlik'), on = isOn('issiqlik') && !!lg0 && (vh.st === 'jurnal' || vh.st === 'doglar');
    if (m.getLayer('joy-heat-l')) m.setLayoutProperty('joy-heat-l', 'visibility', on ? 'visible' : 'none');
    if (on) { const k = `${heatKey}|l`; if (k !== heatLKey) { heatLKey = k; const mu = lstMean(lg0!), fr = geoFrame(S.c), dg = vh.st === 'doglar', sp = heatSpots(lg0!.v, lg0!.n, lg0!.step, mu, S.r, dg ? 2 : 3), num = ['①', '②', '③', '④', '⑤', '⑥'];
      const sg = (d: number) => `${d > 0 ? '+' : '−'}${fmt(Math.abs(d), 1)} °C`;
      (m.getSource('joy-heat-l') as GeoJSONSource).setData(fc((dg ? sp.filter((p, i, A) => p.d > 0 || A.findIndex(q => q.d < 0) === i) : sp).map((p, i) => ({ type: 'Feature', properties: { t: dg ? `${num[i]} ${sg(p.d)}` : sg(p.d), c: dg ? '#ffffff' : p.d > 0 ? '#8f1d12' : '#16467e', hc: dg ? '#0d1627' : '#ffffff' }, geometry: { type: 'Point', coordinates: fr.toGeo([p.x, p.y]) } }))) as never); } } }
  // quyosh: soatlar toʻri + tanlangan soatdagi soyalar
  const sm = SM;
  if (isOn('quyosh') && sm?.hours) {
    const k = `${sm.key}|h|${V('quyosh').st}`; if (k !== sunKey) { sunKey = k; const v = new Float32Array(sm.n * sm.n).fill(NaN); sm.idx.forEach((o, i) => { v[o] = sm.hours![i]; }); upd('joy-sun', gridImage(v, sm.n, sm.step, (sm.n - 1) / 2 * sm.step, sunCol(sm.hours!), 200)); }
    m.setLayoutProperty('joy-sun', 'visibility', 'visible');
  } else m.setLayoutProperty('joy-sun', 'visibility', 'none');
  if (isOn('quyosh') && sm) {
    const [mm, dd] = sunDay(), hr = sunHour(), k = `${sm.key}|${hr}`;
    if (k !== shadowKey) { shadowKey = k; const sp = sunPosition(localToUtcAt(2026, mm, dd, hr, S.c[1], S.c[0]), S.c[1], S.c[0]); upd('joy-shadow', shadowImage(sm.prisms, sp.alt, sp.az, S.r)); }
    m.setLayoutProperty('joy-shadow', 'visibility', 'visible');
  } else m.setLayoutProperty('joy-shadow', 'visibility', 'none');
  paintReja(m);
  paintIso(m);
  paintWind(m);
  focusMap(m);
  // legenda: nishab va xizmatlar
  const lg: HTMLElement[] = [], lgp = (id: LayerId, ...n: (Node | null)[]) => { for (const e of n) if (e instanceof HTMLElement) { e.dataset.l = id; lg.push(e); } };
  if (lg0 && isOn('issiqlik')) lgp('issiqlik', h('div', { class: 'lg' }, h('b', {}, tf('Yer yuzasi harorati: 6 km oʻrtachasidan (${t} °C) farq', { t: fmt(lstMean(lg0), 1) })), ...LST_DEV_BINS.map(([d0, , n], i) => h('span', {}, h('i', { style: `background:${heatCol(i === 0 ? -4 : i === LST_DEV_BINS.length - 1 ? 4 : (d0 + LST_DEV_BINS[i + 1][0]) / 2)}` }), n)), heatNote()));
  if (sm?.hours && isOn('quyosh')) lgp('quyosh', V('quyosh').st === 'soya'
    ? h('div', { class: 'lg' }, h('b', {}, tf('Soyada, soat · ${d}', { d: tr(sunDay()[2]) })), ...SHADE_BINS.map(([v, n]) => h('span', {}, h('i', { style: `background:${rampColor(SHADE_PAL, v / 10)}` }), n)))
    : h('div', { class: 'lg' }, h('b', {}, tf('Quyoshli soatlar · ${d}', { d: tr(sunDay()[2]) })), ...SUN_BINS.map(([, c, n]) => h('span', {}, h('i', { style: `background:${c}` }), tr(n))), h('span', {}, h('i', { style: 'background:#6b6965' }), tr('soya'))));
  if (nm?.reach && isOn('piyoda')) lgp('piyoda', nm.pers === 'hammasi'
    ? h('div', { class: 'lg' }, h('b', {}, tr('10 daqiqada kim qayergacha yetadi')), ...PERSONA_ALL.map(p => h('span', {}, h('i', { style: `background:${p.col}` }), tr(p.name))))
    : walkMode() === 'daqiqa' ? h('div', { class: 'lg' }, h('b', {}, tr('Markazdan yurish, daqiqa')), h('span', {}, h('i', { style: `background:linear-gradient(90deg,${WALK_MIN_PAL.join(',')});width:90px` }), '0 · 5 · 10 · ≥ 15'))
    : h('div', { class: 'lg' }, h('b', {}, tr('Piyoda yetish')), ...([['#3f3a9e', '5 daq'], ['#7b74d6', '10 daq'], ['#b9b4ef', '15 daq']] as const).map(([c, n]) => h('span', {}, h('i', { style: `background:${c}` }), tr(n)))));
  if (nm?.flow && isOn('oqim')) lgp('oqim', h('div', { class: 'lg' }, h('b', {}, tr('Odamlar oqimi (model)')), h('span', {}, h('i', { style: 'background:linear-gradient(90deg,#c9d4f5,#1f2f9e);width:60px' }), tr('past → yuqori'))));
  if (nm?.noise && isOn('shovqin')) lgp('shovqin', h('div', { class: 'lg' }, h('b', {}, tr('Shovqin, Lden dB(A) (model)')), ...NOISE_BINS.map(([t0, , n], i) => (V('shovqin').st === '65' && t0 <= 65 ? null : h('span', {}, h('i', { style: `background:${noiseCol(i === 0 ? 45 : NOISE_BINS[i - 1][0] + 1)}${V('shovqin').st === 'nuqta' ? `;border-radius:50%;transform:scale(${(0.35 + 0.13 * i).toFixed(2)})` : ''}` }), n)))));
  if (isOn('boshreja') && D.gp.v?.zones.length) { const st = V('boshreja').st as GpStyle;
    lgp('boshreja', h('div', { class: 'lg' }, h('b', {}, tr(st === 'strategiya' ? 'Bosh reja: strategiya' : st === 'qavat' ? 'Bosh reja: qavat chegarasi' : 'Bosh reja: funksional zonalar')),
      ...gpLegend(inCircle(D.gp.v.zones, S.c, S.r), st).map(([c, n]) => h('span', {}, h('i', { style: `background:${c};opacity:.7` }), tr(n))),
      D.gp.v.zones.some(z => z.street) ? h('span', {}, h('i', { style: 'background:rgba(230,0,0,.12);box-shadow:inset 0 0 0 1.5px #e60000' }), tr('Qizil chiziq — koʻcha koridori')) : null)); }
  if (isOn('uchastka') && D.kd.v?.parcels.length && !(isOn('boshreja') || V('uchastka').st === 'kontur')) { const st = V('uchastka').st as KdStyle;
    lgp('uchastka', h('div', { class: 'lg' }, h('b', {}, tr(st === 'toifa' ? 'Yer uchastkalari: yer toifasi' : 'Yer uchastkalari: turi')),
      ...(st === 'toifa' ? Object.entries(KD_TOIFA_COL).filter(([t]) => D.kd.v!.parcels.some(p => p.toifa === t)).map(([t, c]) => [c, t]) : kdCounts(kdNear(D.kd.v.parcels)).by.map(([t]) => [`#${(KD_TURI_COLORS[t] ?? 0x999999).toString(16).padStart(6, '0')}`, t]))
        .map(([c, n]) => h('span', {}, h('i', { style: `background:${c};opacity:.75` }), tr(n))))); }
  if (isOn('yuza') && yuzaNow()) lgp('yuza', h('div', { class: 'lg' }, h('b', {}, tr('Yuza tasnifi (OSM, taxminiy)')), ...YUZA_K.filter(([k]) => k !== 'qolgan').map(([, c, n]) => h('span', {}, h('i', { style: `background:${c}` }), tr(n)))));
  if (isOn('uylar') && !inTash(S.c) && POP.v) lgp('uylar', h('div', { class: 'lg' }, h('b', {}, tr('Aholi zichligi, kishi/ga (GHS-POP, 90 m)')), ...GHS_DENS.map(([t, c], i) => h('span', {}, h('i', { style: `background:${c}` }), i === GHS_DENS.length - 1 ? `${t}+` : `${t}–${GHS_DENS[i + 1][0]}`))));
  else if (isOn('uylar') && KAD.v) { const st = V('uylar').st;
    lgp('uylar', st === 'yosh' ? h('div', { class: 'lg' }, h('b', {}, tr('Uylar yoshi (koʻp kvartirali, median)')), ...KAD_ERA.map(([, , c, n], i) => h('span', {}, h('i', { style: `background:${V('uylar').p === 1 ? KAD_ERA_MONO[i] : c}` }), tr(n))))
      : st === 'seysmik' ? h('div', { class: 'lg' }, h('b', {}, tr('Seysmik eʼtibor (saralash)')), ...KAD_SEI.map(([, c, n]) => h('span', {}, h('i', { style: `background:${c}` }), tr(n))))
      : kadOwnerFeats() ? h('div', { class: 'lg' }, h('b', {}, tr('Uy aholisi, kishi (bino darajasi)')), ...([[0, '#fdd0a2'], [50, '#fd8d3c'], [150, '#d94801'], [300, '#a63603'], [600, '#7f2704']] as const).map(([t, c], i, A) => h('span', {}, h('i', { style: `background:${c}` }), i === A.length - 1 ? `${t}+` : `${t}–${A[i + 1][0]}`)))
      : h('div', { class: 'lg' }, h('b', {}, tr('Aholi zichligi, kishi/ga (50 m)')), ...KAD_DENS.map(([t, c], i) => h('span', {}, h('i', { style: `background:${c}` }), i === KAD_DENS.length - 1 ? `${t}+` : `${t}–${KAD_DENS[i + 1][0]}`)))); }
  if (isOn('narx') && D.narx.v) { const k = katOf(V('narx').st), b = narxBreaks(D.narx.v, k), pal = (V('narx').st.split('|')[3] === 'plakat' ? NIGHT_PAL : NARX_PAL).slice(NARX_PAL.length - b.length - 1), f0 = (x: number) => fmt(x, narxDp(k));
    lgp('narx', h('div', { class: 'lg' }, h('b', {}, isIjara(k) ? tr('Ijara, $/m²·oy') : tr('Uy narxi, $/m² (soʻralgan, median)')), ...pal.map((c, i) => h('span', {}, h('i', { style: `background:${c}` }), i === 0 ? `< ${f0(b[0])}` : i === b.length ? `≥ ${f0(b[b.length - 1])}` : `${f0(b[i - 1])}–${f0(b[i])}`)),
      h('span', {}, h('i', { style: 'background:#ffffff;box-shadow:inset 0 0 0 1px #b9b5ad' }), tr('maʼlumot yetarli emas')))); }
  if (isOn('skaner') && SK) lgp('skaner', V('skaner').st === 'zaif'
    ? h('div', { class: 'lg' }, h('b', {}, tr('Eng zaif yoʻnalish')), ...SK_DIMS.map(d => h('span', {}, h('i', { style: `background:${SK_COL[d.id]}` }), tr(d.name))), h('span', {}, h('i', { style: 'background:#dedbd4' }), tr('hammasi meʼyorda')))
    : h('div', { class: 'lg' }, h('b', {}, tr('Ijtimoiy skaner: umumiy ball')), ...SK_BINS.map(([, c, n]) => h('span', {}, h('i', { style: `background:${c}` }), n))));
  if (isOn('izovist') && izCur()) lgp('izovist', h('div', { class: 'lg' }, h('b', {}, tf('Koʻrinadigan joy · ${r} m', { r: izR() })), h('span', {}, h('i', { style: `background:${IZ_COL}` }), tr('hozir koʻrinadi')),
    izMode() === 'marshrut' && S.iz?.tr !== false ? h('span', {}, h('i', { style: 'background:#fde9c9' }), tr('oʻtilgan yoʻlda koʻringan')) : '', izMode() === 'marshrut' ? h('span', {}, h('i', { style: 'background:#e3242b;height:2px' }), tr('marshrut')) : ''));
  if (isOn('nishab') && t) lgp('nishab', h('div', { class: 'lg' }, h('b', {}, tr('Nishab')), ...SLOPE_BINS.map(([, c, n]) => h('span', {}, h('i', { style: `background:${c}` }), tr(n)))));
  if (p.length) lgp('xizmat', h('div', { class: 'lg' }, h('b', {}, tr('Xizmatlar')), ...SVC_KINDS.map(k => h('span', {}, h('i', { class: 'dot', style: `background:${SVC_COL[k]}` }), tr(SVC_SHORT[k])))));
  if (cp.length) lgp('raqobat', h('div', { class: 'lg' }, h('span', {}, h('i', { class: 'dot', style: 'background:#7a5a3c' }), tr((CATS.find(c => c.id === S.cat) ?? CATS[0]).name))));
  renderLegend(lg);
  // shamol guli — markazda
  const w = isOn('shamol') ? windV() : undefined;
  if (rose) { if (w) { rose.getElement().innerHTML = `<div style="opacity:${roseK}">${roseSvg(w.w.petals)}</div>`; rose.setLngLat(S.c as [number, number]).addTo(m); } else rose.remove(); }
  if (rlab) {
    const e = rlab.getElement(), kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180);
    e.textContent = tf('${r} m · ${m} daqiqa piyoda', { r: S.r, m: walkMin(S.r) });
    rlab.setLngLat([S.c[0] + S.r / kx, S.c[1]]);
  }
}
/** Issiqlik rangi: tanlangan shkala; intensivlik — kontrast (kichik farqlar ham koʻrinsin) */
/** Quyosh qatlami rangi: «Quyosh soatlari» — SUN_BINS; «Soya soatlari» — kunduzgi mumkin boʻlgan soatdan (eng ochiq nuqta) quyoshli soatlar ayirmasi */
function sunCol(hours: ArrayLike<number>): (x: number) => string | null {
  if (V('quyosh').st !== 'soya') return x => Number.isNaN(x) ? null : sunColor(x);
  let mx = 0; for (let i = 0; i < hours.length; i++) if (hours[i] > mx) mx = hours[i];
  return x => Number.isNaN(x) ? null : rampColor(SHADE_PAL, Math.max(0, mx - x) / 10);
}
/** Issiqlik uslublari (13.11, kanvas 1–4): Jurnal (±0,5 °C rangsiz + yorliqlar), Binolar (har bino — u turgan katak rangi),
 *  Issiq dogʻlar (±1 °C ichi toʻq fon, konturlar), Koʻchalar va tomlar (koʻcha — issiq rang, toʻqligi katakka qarab; tomlar; bogʻlar yashil).
 *  Hammasi faqat tahlil doirasi ichida (canvas clip). Bino/koʻcha rangi — 100 m katak qiymati, alohida tom oʻlchovi emas. */
/** Yuza tasnifi (13.11, kanvas 15): OSM binolar (tom), yoʻllar (toifa kengligi bilan), yashil, suv — doira ichida rasterlab ulush sanaladi */
type YuzaK = 'tom' | 'yol' | 'yashil' | 'suv' | 'qolgan';
const YUZA_K: [YuzaK, string, string][] = [['tom', '#5b5f6b', 'Bino tomlari'], ['yol', '#c9b38f', 'Yoʻl, trotuar'], ['yashil', '#7fb069', 'Yashil (OSM)'], ['suv', '#6fa8dc', 'Suv'], ['qolgan', '#efece6', 'Qolgan']];
let YZ: { key: string; url: string; coords: [number, number][]; share: Record<YuzaK, number> } | null = null;
function yuzaNow(): typeof YZ {
  const key = `${S.c.join()}|${S.r}|${axBundle?.key}`; if (YZ?.key === key) return YZ;
  if (!axBundle || axBundle.key !== `${S.c.join()}|${S.r + 100}`) return null;
  const px = 640, clip = S.r, k = px / (2 * clip), cv = document.createElement('canvas'); cv.width = cv.height = px;
  const cx = cv.getContext('2d')!, fr = geoFrame(S.c), P = (q: LngLat): [number, number] => { const [x, y] = fr.toLocal(q); return [(x + clip) * k, (clip - y) * k]; };
  const ring = (r: LngLat[]) => r.forEach((q, i) => { const [a, b] = P(q); if (i) cx.lineTo(a, b); else cx.moveTo(a, b); });
  const col = Object.fromEntries(YUZA_K.map(([kk, c]) => [kk, c])) as Record<YuzaK, string>, o = axBundle.b.osm;
  cx.save(); cx.beginPath(); cx.arc(px / 2, px / 2, clip * k, 0, 2 * Math.PI); cx.clip();
  cx.fillStyle = col.yashil; for (const a of o.green) { cx.beginPath(); for (const r of a.rings) ring(r); cx.fill('evenodd'); }
  cx.fillStyle = col.suv; for (const a of o.water) { cx.beginPath(); for (const r of a.rings) ring(r); cx.fill('evenodd'); }
  cx.strokeStyle = col.yol; cx.lineCap = 'round'; cx.lineJoin = 'round';
  for (const r of o.roads) { cx.lineWidth = Math.max(1, Math.min(30, r.w || 6) * k); cx.beginPath(); ring(r.pts); cx.stroke(); }
  cx.fillStyle = col.tom; for (const b of o.buildings) { cx.beginPath(); for (const r of b.rings) ring(r); cx.fill('evenodd'); }
  cx.restore();
  const im = cx.getImageData(0, 0, px, px).data, rgb = YUZA_K.slice(0, 4).map(([kk, c]) => [kk, parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] as const);
  const cnt: Record<YuzaK, number> = { tom: 0, yol: 0, yashil: 0, suv: 0, qolgan: 0 }; let tot = 0;
  for (let r = 0; r < px; r++) for (let q = 0; q < px; q++) {
    if (Math.hypot(q + 0.5 - px / 2, r + 0.5 - px / 2) > clip * k) continue; tot++; const i = (r * px + q) * 4;
    if (im[i + 3] < 128) { cnt.qolgan++; continue; }
    let best: YuzaK = 'qolgan', bd = Infinity; for (const [kk, R, G, B] of rgb) { const d = (im[i] - R) ** 2 + (im[i + 1] - G) ** 2 + (im[i + 2] - B) ** 2; if (d < bd) { bd = d; best = kk; } } cnt[best]++;
  }
  const share = Object.fromEntries(Object.entries(cnt).map(([kk, v]) => [kk, tot ? v / tot : 0])) as Record<YuzaK, number>;
  const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132;
  YZ = { key, url: cv.toDataURL(), coords: [[S.c[0] - clip / kx, S.c[1] + clip / ky], [S.c[0] + clip / kx, S.c[1] + clip / ky], [S.c[0] + clip / kx, S.c[1] - clip / ky], [S.c[0] - clip / kx, S.c[1] - clip / ky]], share };
  return YZ;
}
function heatImage(g: LstGrid, st: string, vecOk: boolean): { url: string; coords: [number, number][] } {
  const mu = lstMean(g), dAt = (x: number, y: number) => bilinear(g.v, g.n, g.step, x, y) - mu;
  if (st === 'geks') return hexImage(g.v, g.n, g.step, S.r, v => Number.isNaN(v) ? null : heatCol(v - mu), 210, S.r);
  if (st === 'jurnal') return smoothImage(g.v, g.n, g.step, S.r, v => Number.isNaN(v) || Math.abs(v - mu) < 0.5 ? null : heatCol(v - mu), 220);
  if (st === 'doglar') return smoothImage(g.v, g.n, g.step, S.r, v => Number.isNaN(v) ? null : v - mu < 1 ? '#0d1627' : rampColor(['#f6b27c', '#e8743b', '#c4381f', '#7a160c'], Math.min(1, (v - mu - 1) / 3)), 245);   // 13.11 (haqiqiy maʼlumot): faqat issiq dogʻlar uzluksiz rangda; salqin — konturlar
  if ((st !== 'binolar' && st !== 'kochalar') || !vecOk || !axBundle) return smoothImage(g.v, g.n, g.step, S.r, v => Number.isNaN(v) ? null : heatCol(v - mu), 210);
  const px = 768, clip = S.r, k = px / (2 * clip), cv = document.createElement('canvas'); cv.width = cv.height = px;
  const cx = cv.getContext('2d')!, fr = geoFrame(S.c), P = (q: LngLat): [number, number] => { const [x, y] = fr.toLocal(q); return [(x + clip) * k, (clip - y) * k]; };
  cx.beginPath(); cx.arc(px / 2, px / 2, clip * k, 0, 2 * Math.PI); cx.clip();
  const o = axBundle.b.osm, ring = (r: LngLat[]) => { r.forEach((q, i) => { const [a, b] = P(q); if (i) cx.lineTo(a, b); else cx.moveTo(a, b); }); cx.closePath(); };
  const ctr = (r: LngLat[]) => { let a = 0, b = 0; for (const q of r) { const [x, y] = fr.toLocal(q); a += x; b += y; } return [a / r.length, b / r.length]; };
  if (st === 'kochalar') {
    cx.fillStyle = isDark() ? '#24402c' : '#cfe6c0';
    for (const a of o.green) { cx.beginPath(); for (const r of a.rings) ring(r); cx.fill('evenodd'); }
    const warm = ['#fbe3cf', '#f6b27c', '#e06a35', '#a8321b', '#6e1a0e'];
    cx.lineCap = 'round'; cx.lineJoin = 'round';
    for (const r of o.roads) for (let i = 1; i < r.pts.length; i++) {
      const a = fr.toLocal(r.pts[i - 1]), b = fr.toLocal(r.pts[i]), d = dAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); if (Number.isNaN(d)) continue;
      cx.strokeStyle = rampColor(warm, Math.max(0, Math.min(1, 0.4 + d / 8))); cx.lineWidth = Math.max(1.5, Math.min(30, r.w || 6) * k);
      cx.beginPath(); cx.moveTo(...P(r.pts[i - 1])); cx.lineTo(...P(r.pts[i])); cx.stroke();
    }
  }
  cx.strokeStyle = isDark() ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.7)'; cx.lineWidth = 0.6;
  for (const b of o.buildings) { const r = b.rings[0]; if (!r || r.length < 3) continue; const [x, y] = ctr(r), d = dAt(x, y); if (Number.isNaN(d)) continue; cx.fillStyle = Math.abs(d) < 0.5 ? (isDark() ? '#4a4740' : '#cdc4b5') : heatCol(d); /* fonga teng — neytral, lekin koʻrinadi */ cx.beginPath(); for (const rr of b.rings) ring(rr); cx.fill('evenodd'); cx.stroke(); }
  const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132;
  return { url: cv.toDataURL(), coords: [[S.c[0] - clip / kx, S.c[1] + clip / ky], [S.c[0] + clip / kx, S.c[1] + clip / ky], [S.c[0] + clip / kx, S.c[1] - clip / ky], [S.c[0] - clip / kx, S.c[1] - clip / ky]] };
}
/** Uslubga xos izoh (shartli belgilar ostida) */
function heatNote(): HTMLElement | null {
  const st = V('issiqlik').st, t = st === 'jurnal' ? tr('±0,5 °C — rangsiz (fonga teng)') : st === 'doglar' ? tr('Fondan ±1 °C ichidagi hudud koʻrsatilmaydi; chiziqlar: +1, +2, +3 va −1, −2 °C') : st === 'binolar' ? tr('Bino rangi — u turgan 100 m katak qiymati, alohida tom oʻlchovi emas') : st === 'kochalar' ? tr('Uslub koʻrinishi, alohida oʻlchov emas: koʻcha va tom bitta 100 m katak qiymatini oladi; yashil — bogʻ, maysa') : '';
  return t ? h('em', { class: 't-small', style: 'display:block;flex-basis:100%;font-style:normal;opacity:.8' }, t) : null;
}
function heatCol(d: number): string { const v = V('issiqlik'), pal = VIEW.issiqlik.pals![v.p][1]; return rampColor(pal, 0.5 + d / (2 * (4.6 - 3.4 * v.k))); }
function noiseCol(db: number): string { const v = V('shovqin'), pd = VIEW.shovqin.pals![v.p], pal = (isDark() && PAL_DARK[pd[0]]) || pd[1], i = NOISE_BINS.findIndex(([t]) => db < t); return pal[Math.min(pal.length - 1, i < 0 ? pal.length - 1 : i)]; }
/** Izochiziqlar va strelkalar: relyef (topo), nishab (pasayish), issiqlik (izotermalar), shovqin (izofonlar) */
function paintIso(m: MLMap): void {
  const vis = (id: string, on: boolean) => { if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); };
  const t = D.ter.v, lg0 = D.lst.v, nz = NM?.noise;
  const topoOn = isOn('relyef') && !!t && V('relyef').st === 'topo', arrOn = isOn('nishab') && !!t && V('nishab').st === 'strelka';
  const vi = V('issiqlik'), vn = V('shovqin');
  const heatIso = isOn('issiqlik') && !!lg0 && (vi.st === 'izoterma' || vi.st === 'doglar'), noiseIso = isOn('shovqin') && !!nz && vn.st === 'kontur';
  const key = [S.c.join(), S.r, topoOn, arrOn, heatIso && `${lg0!.year}|${lg0!.src}|${vi.p}|${vi.k.toFixed(2)}|${vi.st}`, noiseIso && `${NM!.key}|${vn.p}`, isDark()].join('|');
  vis('joy-topo', topoOn); vis('joy-topo-l', topoOn); vis('joy-arr', arrOn); vis('joy-iso', heatIso || noiseIso);
  if (key === isoKey) return; isoKey = key;
  const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132;
  const geo = (c: LngLat) => (p: [number, number]) => [c[0] + p[0] / kx, c[1] + p[1] / ky];
  const topo: unknown[] = [], iso: unknown[] = [], arr: unknown[] = [];
  if (topoOn && t) {
    const g = t.g, rng = g.max - g.min, st = [0.5, 1, 2, 5, 10, 20].find(v => rng / v <= 28) ?? 20, lv: number[] = [];
    for (let v = Math.ceil(g.min / st) * st; v <= g.max; v += st) lv.push(v);
    const off = ctrOff(g.center);
    for (const L of isolines(g.h, g.n, g.step, lv, S.r * 1.15)) for (const line of joinSegs(L.segs)) if (line.length > 2) for (const part of clipAt(line, off, S.r)) topo.push({ type: 'Feature', properties: { mj: Math.round(L.lv / st) % 5 === 0, lb: `${Math.round(L.lv)} m` }, geometry: { type: 'LineString', coordinates: part.map(geo(g.center)) } });
  }
  if (arrOn && t) {
    const g = t.g, n = g.n, sp = Math.max(1, Math.round((S.r / 9) / g.step)), R0 = (n - 1) / 2 * g.step;
    for (let j = sp; j < n - sp; j += sp) for (let i = sp; i < n - sp; i += sp) {
      const x = -R0 + i * g.step, y = -R0 + j * g.step; if (x * x + y * y > S.r * S.r) continue;
      const dx = (g.h[j * n + i + 1] - g.h[j * n + i - 1]) / (2 * g.step), dy = (g.h[(j + 1) * n + i] - g.h[(j - 1) * n + i]) / (2 * g.step), sl = Math.hypot(dx, dy) * 100;
      if (!(sl > 0.7)) continue;
      arr.push({ type: 'Feature', properties: { r: Math.atan2(-dx, -dy) * 180 / Math.PI, s: 0.55 + Math.min(1, sl / 8) * 0.75 }, geometry: { type: 'Point', coordinates: geo(g.center)([x, y]) } });
    }
  }
  if (heatIso && lg0) {
    const mu = lstMean(lg0); let lo = Infinity, hi = -Infinity; for (const v of lg0.v) if (!Number.isNaN(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const dg = vi.st === 'doglar', lv: number[] = [];
    if (dg) for (const d of [-2, -1, 1, 2, 3]) lv.push(mu + d);   // 13.11 (kanvas 3): +1, +2, +3 va −1, −2 °C konturlari
    else for (let v = Math.ceil((lo - mu) * 2) / 2; v <= hi - mu; v += 0.5) lv.push(mu + v);
    for (const L of isolines(lg0.v, lg0.n, lg0.step, lv, S.r)) for (const line of joinSegs(L.segs)) for (const part of clipLine(line, S.r)) iso.push({ type: 'Feature', properties: dg ? { c: L.lv > mu ? '#ffe2c4' : '#bfe3ff', mj: Math.abs(L.lv - mu) >= 1.99 } : { c: heatCol(L.lv - mu), mj: Math.abs((L.lv - mu) % 1) < 0.01 }, geometry: { type: 'LineString', coordinates: part.map(geo(S.c)) } });
  }
  if (noiseIso && nz) for (const L of isolines(nz.v, nz.n, nz.step, [50, 55, 60, 65, 70, 75])) for (const line of joinSegs(L.segs)) for (const part of clipLine(line, S.r)) iso.push({ type: 'Feature', properties: { c: noiseCol(L.lv + 0.1), mj: L.lv === 65 }, geometry: { type: 'LineString', coordinates: part.map(geo(S.c)) } });
  (m.getSource('joy-topo') as GeoJSONSource).setData(fc(topo) as never);
  (m.getSource('joy-arr') as GeoJSONSource).setData(fc(arr) as never);
  (m.getSource('joy-iso') as GeoJSONSource).setData(fc(iso) as never);
}
/** Planda shamol oqimi: oqim chiziqlari binolarni aylanib oʻtadi; rang va qalinlik — nisbiy tezlik */
let windKey = '', windRaf = 0;
function paintWind(m: MLMap): void {
  const w = windV(), vw = V('shamol'), fld = vw.st === 'maydon', on = isOn('shamol') && !!w && (vw.st === 'oqim' || fld);
  for (const id of ['joy-wind', 'joy-wind-a']) if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  if (m.getLayer('joy-windf')) m.setLayoutProperty('joy-windf', 'visibility', on && fld ? 'visible' : 'none');
  windAnim(m, false);
  if (!on || !w) return;
  if (!axBundle && !axBusy) void needCtx();
  const key = [S.c.join(), S.r, w.w.k, axBundle?.key ?? '-', vw.p, vw.k.toFixed(1), vw.st].join('|');
  if (key === windKey) return; windKey = key;
  const fr = geoFrame(S.c), R = S.r * 1.05, blds: [number, number][][] = [];
  for (const b of axBundle?.b.osm.buildings ?? []) { const r = b.rings[0]; if (!r?.length) continue; const L = r.map(p => fr.toLocal(p) as [number, number]); if (L.some(([x, y]) => Math.abs(x) < R && Math.abs(y) < R)) blds.push(L); }
  const pal = VIEW.shamol.pals![vw.p][1], lines = windFlow(blds, w.w.k * 22.5, R, 0.25 + 0.6 * vw.k), feats: unknown[] = [];
  // 13.11: «kometa» izlari — har oqim chizigʻi boʻylab uchi qalin, dumi ingichka va shaffof qisqa izlar (punktir oʻrniga)
  const CL = 18, GAP = 9, PC = 6;
  lines.forEach((L, li) => {
    for (let i = (li * 7) % (CL + GAP); i < L.pts.length - 2; i += CL + GAP) {
      const end = Math.min(L.pts.length, i + CL + 1);
      for (let q = 0; q < PC; q++) {
        const a = i + Math.floor((end - i - 1) * q / PC), b = i + Math.floor((end - i - 1) * (q + 1) / PC) + 1; if (b - a < 2) continue;
        const seg = L.pts.slice(a, b), vv = L.v.slice(a, b).reduce((x, y) => x + y, 0) / (b - a), t = (q + 1) / PC;
        for (const part of clipLine(seg, S.r)) feats.push({ type: 'Feature', properties: fld ? { c: '#ffffff', w: (0.3 + 1.1 * t) * (0.7 + 0.6 * vv), o: 0.15 + 0.8 * t, h: false } : { c: rampColor(pal, 0.3 + 0.7 * vv), w: (0.35 + 1.6 * t) * (0.6 + 0.9 * vv) * (0.6 + 0.6 * vw.k), o: 0.12 + 0.83 * t, h: false }, geometry: { type: 'LineString', coordinates: part.map(p => fr.toGeo(p)) } });
      }
    }
  });
  (m.getSource('joy-wind') as GeoJSONSource).setData(fc(feats) as never);
  if (fld) { const g = windSpeedGrid(blds, w.w.k * 22.5, R, 140), im = smoothImage(g.v, g.n, g.step, S.r, v => Number.isNaN(v) ? '#070c1c' : rampColor(WIND_FIELD_PAL, Math.min(1, v * (0.5 + 0.4 * vw.k))), 245); (m.getSource('joy-windf') as unknown as { updateImage: (o: unknown) => void }).updateImage({ url: im.url, coordinates: im.coords }); }
}
/** «Jonli» oqim: chiziq punktiri siljiydi (harakat kamaytirilgan boʻlsa — yoʻq) */
function windAnim(m: MLMap, on: boolean): void {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!on || still) { if (windRaf) { cancelAnimationFrame(windRaf); windRaf = 0; if (m.getLayer('joy-wind')) m.setPaintProperty('joy-wind', 'line-dasharray', undefined as never); } return; }
  if (windRaf) return;
  const seq = [[0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0], [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5]];
  let i = 0, last = 0;
  const tick = (t: number) => { windRaf = requestAnimationFrame(tick); if (t - last < 70) return; last = t; if (!m.getLayer('joy-wind')) return; m.setPaintProperty('joy-wind', 'line-dasharray', seq[i = (i + 1) % seq.length]); };
  windRaf = requestAnimationFrame(tick);
}
/** Xizmat piktogrammasi (48 px, retina): rangli doira, oq chiziqli belgi */
const SVC_GLYPH: Partial<Record<Svc, string>> = {
  maktab: 'M-4 1h8M-4 1v-3l4-2 4 2v3M0 -4v-2M-2 1v3h4v-3', mtm: 'M-3 4v-5l3-3 3 3v5zM0 4v-3', poliklinika: 'M-1.3 -4h2.6v2.7h2.7v2.6h-2.7v2.7h-2.6v-2.7h-2.7v-2.6h2.7z',
  dorixona: 'M-3.5 1.5l5-5a2 2 0 0 1 2.8 2.8l-5 5a2 2 0 0 1-2.8-2.8zM-1 -1l2.8 2.8', savdo: 'M-4 -2h8l-1 6h-6zM-2 -2v-1.5a2 2 0 0 1 4 0v1.5', sport: 'M-4 0h8M-3 -2v4M3 -2v4M-4.5 -1v2M4.5 -1v2',
  bekat: 'M-3 -4h6v6h-6zM-3 -1h6M-2 4v-2M2 4v-2', metro: 'M-4 3.5l1.5-7 2.5 5 2.5-5 1.5 7', mahalla: 'M-4 4v-5l4-3 4 3v5zM-1 4v-3h2v3',
};
function svcIcon(k: Svc): ImageData {
  const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d')!;
  g.fillStyle = SVC_COL[k]; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(24, 24, 20, 0, Math.PI * 2); g.fill(); g.stroke();
  g.save(); g.translate(24, 24); g.scale(2.4, 2.4); g.lineWidth = 1.3; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(SVC_GLYPH[k] ?? 'M-2 0h4')); g.restore();
  return g.getImageData(0, 0, 48, 48);
}
/** Raqobatchilar ikonkalari (13.11, kanvas 14c): har biznes toifasi — oʻz piktogrammasi, raqobat rangida */
const COMP_GLYPH: Record<string, string> = {
  cafe: 'M-3.5 -1h6v2.5a3 3 0 0 1-6 0zM2.5 0h1a1.3 1.3 0 0 1 0 2.6h-1.2M-1.5 -4v1.5M0.5 -4v1.5', rest: 'M-3 -4v3a1.3 1.3 0 0 0 2.6 0v-3M-1.7 -1v5M2.5 4v-8a2 3 0 0 0-1.4 3v2h1.4',
  food: 'M-4 -1.5h8l-1.2 5.5h-5.6zM-2.5 -1.5l1.5-2.5M2.5 -1.5l-1.5-2.5', pharm: 'M-1.3 -4h2.6v2.7h2.7v2.6h-2.7v2.7h-2.6v-2.7h-2.7v-2.6h2.7z',
  beauty: 'M-2.5 -3.5l5 7M2.5 -3.5l-5 7M-2.5 3.5a1 1 0 1 0 0.01 0M2.5 3.5a1 1 0 1 0 0.01 0', cloth: 'M-1.5 -4l-3 2 1.2 2 1-0.6v4.6h4.6v-4.6l1 0.6 1.2-2-3-2a1.5 1.5 0 0 1-3 0z',
  fit: 'M-4 0h8M-3 -2v4M3 -2v4M-4.5 -1v2M4.5 -1v2', bank: 'M-4 4h8M-3.5 -1.5h7l-3.5-2.5zM-2.5 -1v4M0 -1v4M2.5 -1v4',
};
function compIcon(id: string): ImageData {
  const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d')!;
  g.fillStyle = '#7a5a3c'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(24, 24, 20, 0, Math.PI * 2); g.fill(); g.stroke();
  g.save(); g.translate(24, 24); g.scale(2.4, 2.4); g.lineWidth = 1.3; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(COMP_GLYPH[id] ?? 'M-2 0h4')); g.restore();
  return g.getImageData(0, 0, 48, 48);
}
/** Fokus: faol boʻlmagan qatlamlar xira (bir nechta qatlam yoqilganda) */
function focusMap(m: MLMap): void {
  const a = actId(), k = (id: LayerId) => (S.on.length > 1 && a && a !== id ? FOCUS_DIM : 1);
  const set = (layer: string, prop: string, v: unknown) => { if (m.getLayer(layer)) m.setPaintProperty(layer, prop, v); };
  const q = (id: LayerId, lo: number, hi: number) => (lo + (hi - lo) * V(id).k) * k(id);
  set('joy-hs', 'hillshade-exaggeration', q('relyef', 0.2, 1)); set('joy-gips', 'raster-opacity', q('relyef', 0.35, 0.85));
  set('joy-topo', 'line-opacity', q('relyef', 0.35, 1)); set('joy-topo-l', 'text-opacity', k('relyef'));
  set('joy-slope', 'raster-opacity', q('nishab', 0.35, 0.95));
  set('joy-windf', 'raster-opacity', q('shamol', 0.55, 0.92)); set('joy-yuza', 'raster-opacity', q('yuza', 0.45, 0.9));   // 13.11: faol boʻlmaganda xira (fokus)
  set('joy-narx-f', 'fill-opacity', V('narx').st.split('|')[3] === 'plakat' ? Math.max(0.6, q('narx', 0.7, 0.96)) : q('narx', 0.35, 0.9));   // plakat — xarita deyarli yopiladi (tungi fon) set('joy-narx-l', 'line-opacity', 0.8 * k('narx')); set('joy-arr', 'icon-opacity', q('nishab', 0.4, 1));
  set('joy-kad', 'raster-opacity', q('uylar', 0.35, 0.88) * (isOn('uylar') && kadOwnerFeats() ? 0.35 : 1));
  set('joy-kadb', 'fill-opacity', q('uylar', 0.4, 0.92));
  set('joy-gp-f', 'fill-opacity', q('boshreja', 0.3, 0.8)); set('joy-gp-r', 'fill-opacity', 0.1 * k('boshreja')); set('joy-gp-rl', 'line-opacity', k('boshreja')); set('joy-gp-l', 'line-opacity', 0.9 * k('boshreja')); set('joy-gp-o', 'line-opacity', RJ_FAINT * k('boshreja'));
  // uchastkalar: bosh reja bilan birga yoki «Kontur» — faqat chegara (zona rangi oʻqilsin)
  set('joy-kd-f', 'fill-opacity', V('uchastka').st === 'kontur' || isOn('boshreja') ? 0 : q('uchastka', 0.3, 0.8)); set('joy-kd-l', 'line-opacity', 0.65 * k('uchastka')); set('joy-kd-o', 'line-opacity', RJ_FAINT * k('uchastka'));
  set('joy-heat', 'raster-opacity', V('issiqlik').st === 'doglar' ? Math.min(1, q('issiqlik', 0.6, 1)) : q('issiqlik', 0.3, 0.85) * (V('issiqlik').st === 'izoterma' ? 0.45 : /^(binolar|kochalar)$/.test(V('issiqlik').st) ? 1.15 : 1));
  set('joy-iso', 'line-opacity', Math.max(q('issiqlik', 0.5, 1), q('shovqin', 0.5, 1)));
  set('joy-sun', 'raster-opacity', q('quyosh', 0.35, 0.95));
  set('joy-shadow', 'raster-opacity', q('quyosh', 0.2, 0.55));
  set('joy-noise', 'raster-opacity', V('shovqin').st === 'nuqta' ? q('shovqin', 0.55, 1) : q('shovqin', 0.3, 0.9) * (V('shovqin').st === 'kontur' ? 0.25 : 1));
  set('joy-walk', 'line-opacity', q('piyoda', 0.45, 1));
  set('joy-skan-f', 'fill-opacity', q('skaner', 0.5, 0.95));
  set('joy-iz-f', 'fill-opacity', q('izovist', 0.45, 0.95)); set('joy-izv', 'raster-opacity', q('izovist', 0.45, 0.9)); set('joy-iz-t', 'fill-opacity', 0.1 * k('izovist'));
  set('joy-wind', 'line-opacity', q('shamol', 0.45, 1)); set('joy-wind-a', 'icon-opacity', q('shamol', 0.45, 1));
  set('joy-flow', 'line-opacity', q('oqim', 0.45, 1));
  set('joy-flow', 'line-width', ['interpolate', ['linear'], ['get', 'f'], 0.1, 0.6 + V('oqim').k, 1, 3 + 9 * V('oqim').k]);
  // «Yoʻllar dastasi» (13.11, kanvas 13b): bitta binafsha rang, shaffoflik — oqim kuchi; koʻp yoʻl ustma-ust tushgan joy toʻqroq
  const dasta = V('oqim').st === 'dasta';
  set('joy-flow', 'line-color', dasta ? '#5b1f8a' : ['interpolate', ['linear'], ['get', 'f'], 0.1, '#c9d4f5', 0.5, '#6f82e0', 1, '#1f2f9e']);
  if (dasta) { set('joy-flow', 'line-opacity', ['*', q('oqim', 0.5, 1), ['interpolate', ['linear'], ['get', 'f'], 0.1, 0.18, 1, 0.95]]); set('joy-flow', 'line-width', ['interpolate', ['linear'], ['get', 'f'], 0.1, 0.8, 1, 2 + 4 * V('oqim').k]); }
  const x = k('xizmat'), c = k('raqobat');
  set('joy-poi', 'circle-opacity', ['case', ['get', 'in'], x, 0.35 * x]); set('joy-poi', 'circle-stroke-opacity', ['case', ['get', 'in'], x, 0.35 * x]);
  set('joy-comp', 'circle-opacity', ['case', ['get', 'in'], c, 0.4 * c]); set('joy-comp', 'circle-stroke-opacity', c);
  { const vis = (l: string, on: boolean) => { if (m.getLayer(l)) m.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none'); };
    const hm = isOn('raqobat') && V('raqobat').st === 'zichlik', cv = isOn('xizmat') && V('xizmat').st === 'qamrov';
    vis('joy-comp-hm', hm); set('joy-comp-hm', 'heatmap-opacity', q('raqobat', 0.35, 0.9)); if (hm) { set('joy-comp', 'circle-opacity', 0.25 * c); set('joy-comp', 'circle-stroke-opacity', 0.4 * c); }
    vis('joy-cov-f', cv); vis('joy-cov-l', cv); set('joy-cov-f', 'fill-opacity', 0.1 * x);
    set('joy-flow', 'line-blur', V('oqim').st === 'nur' ? 2 + 4 * V('oqim').k : 0); }
  { const ci = isOn('raqobat') && V('raqobat').st === 'ikonka'; if (m.getLayer('joy-comp-i')) { m.setLayoutProperty('joy-comp-i', 'visibility', ci ? 'visible' : 'none'); m.setLayoutProperty('joy-comp-i', 'icon-image', `comp-${S.cat}`); m.setPaintProperty('joy-comp-i', 'icon-opacity', ['case', ['get', 'in'], c, 0.45 * c]); } if (ci) { set('joy-comp', 'circle-opacity', 0); set('joy-comp', 'circle-stroke-opacity', 0); } }
  { const pf = isOn('xizmat') && V('xizmat').st === 'pufak'; if (m.getLayer('joy-poi-h')) { m.setLayoutProperty('joy-poi-h', 'visibility', pf ? 'visible' : 'none'); m.setPaintProperty('joy-poi-h', 'circle-opacity', ['case', ['get', 'in'], 0.28 * x, 0.1 * x]); } }
  { const ic = isOn('xizmat') && V('xizmat').st === 'ikonka'; if (m.getLayer('joy-poi-i')) { m.setLayoutProperty('joy-poi-i', 'visibility', ic ? 'visible' : 'none'); m.setPaintProperty('joy-poi-i', 'icon-opacity', ['case', ['get', 'in'], x, 0.45 * x]); } if (ic) { set('joy-poi', 'circle-opacity', 0); set('joy-poi', 'circle-stroke-opacity', 0); } }
  roseK = k('shamol') * (isOn('shamol') && V('shamol').st === 'oqim' ? 0.45 : 1);
}
/* ---------------- Albom, hisobot va plakat (26.10) ---------------- */
type AlbKind = 'hisobot' | 'albom' | 'plakat';
const ALB = (() => { try { return JSON.parse(localStorage.getItem('joy-albom') || 'null') as { k?: AlbKind; f?: 'doira' | 'kvadrat'; t?: 'oq' | 'qora'; /** 25.11: plakat — tik / yotiq */ o?: 'p' | 'l'; /** 16.11 (egasi): har qatlam albomda qaysi koʻrinishda chiqadi */ st?: Record<string, string>; /** bir qatlamdan bir necha uslub — har biri alohida varaq */ ms?: Record<string, string[]>; /** albomga chiqmaydigan qatlamlar */ ex?: string[] } | null; } catch { return null; } })() ?? {};
/** Albomdagi koʻrinish: tanlangani, aks holda ekrandagisi (piyoda — sukut boʻyicha «Har koʻcha daqiqasi», uzoqqa qarab rang oʻzgaradi) */
function albSt(id: LayerId): string {
  const cur = V(id).st, v = ALB.st?.[id], d = VIEW[id];
  if (v && (d?.styles?.some(x => x[0] === v) || (d?.axes && v.split('|').length === d.axes.length))) return v;
  return id === 'piyoda' && cur.split('|')[0] !== 'hammasi' ? `${cur.split('|')[0]}|daqiqa` : cur;
}
/** Albom oynasida koʻrinish tanlanadigan qatlamlar (izovist rejimi ogʻir hisob — ekrandagisi olinadi) */
const albStOk = (id: string) => !!(VIEW[id]?.styles || VIEW[id]?.axes) && id !== 'izovist';
/** 16.11 (egasi: «xohlasa bitta boʻlimdan ikkita, xohlasa bitta, xohlasa oʻchiq»): qatlamning albomdagi varaqlari — har biri bitta uslub */
function albVariants(id: LayerId): string[] {
  if (ALB.ex?.includes(id)) return [];
  if (!albStOk(id)) return [V(id).st];
  const d = VIEW[id];
  if (d.styles) { const m = (ALB.ms?.[id] ?? []).filter(v => d.styles!.some(x => x[0] === v)); return m.length ? m : [albSt(id)]; }
  return [albSt(id)];
}
const albStName = (id: LayerId, st: string): string => { const d = VIEW[id]; return d?.styles ? tr(d.styles.find(x => x[0] === st)?.[1] ?? st) : d?.axes ? st.split('|').map((v, i) => tr(d.axes![i][1].find(x => x[0] === v)?.[1] ?? v)).slice(-1)[0] : st; };
const albSave = () => { try { localStorage.setItem('joy-albom', JSON.stringify(ALB)); } catch { /* */ } };
function cityName(): string {
  // 25.11: geokoder bergan shahar / tuman markazi (shu nuqta uchun); boʻlmasa — vaqt mintaqasi shahri faqat oʻsha shahar ichida (Toshkent), aks holda boʻsh (plakatda manzil chiqadi)
  if (revCity?.c === S.c.join() && revCity.v) return revCity.v;
  const tz = placeOf(S.c[0], S.c[1]).tz ?? '', c = tz.split('/').pop()?.replace(/_/g, ' ') ?? '', lang = getLang();
  if (c !== 'Tashkent' || !inTash(S.c)) return '';
  const loc: Partial<Record<string, string>> = { uz: 'Toshkent', ru: 'Ташкент', uk: 'Ташкент', kk: 'Ташкент', es: 'Taskent', fr: 'Tachkent', az: 'Daşkənd', tr: 'Taşkent' };
  return loc[lang] ?? c;
}
/** Albom oynasi ochiq boʻlsa — qatlamlar holati oʻzgarganda qayta chizish (renderRight chaqiradi) */
let albSync: (() => void) | null = null;
/** Oʻngdagi kartalar holati: ok · load · err · na (karta — ekrandagi yagona manba; nishab relyef kartasida) */
function cardStates(): Map<LayerId, string> {
  return new Map([...right.querySelectorAll<HTMLElement>('.joy-card[data-card]')].map(el => [el.dataset.card as LayerId, el.dataset.st ?? 'ok']));
}
/** 01.12: albom / hisobot yuklanayotgan qatlamni jimgina tashlab ketardi — endi yoqilgan qatlamlar natijasi kutiladi (eng koʻpi bilan maxMs).
 *  Qaytaradi: kutib ham kelmagan qatlamlar (yuklanmoqda yoki xato) — foydalanuvchiga aytiladi. */
async function settle(maxMs = 90_000): Promise<LayerId[]> {
  const of = (st: string) => [...cardStates()].filter(([, v]) => v === st).map(([k]) => k);
  const t0 = performance.now(); let said = -1;
  for (let n = of('load').length; n && performance.now() - t0 < maxMs; n = of('load').length) {
    if (n !== said) { said = n; toast(tf('${n} ta qatlam yuklanmoqda — kutilmoqda…', { n })); }
    await new Promise(r => setTimeout(r, 300));
  }
  return [...of('load'), ...of('err')];
}
const layerName = (id: LayerId) => tr(LAYERS.find(l => l.id === id)!.name);
function albomDialog(): void {
  document.getElementById('albDlg')?.remove();
  const back = h('div', { class: 'alb-back' });
  const kinds: [AlbKind, string, string][] = [['hisobot', 'Qisqa hisobot', 'A4 · muqova, qisqa xulosa, har qatlamga sahifa'], ['albom', 'Albom varaqlari', 'A3 · Shveytsar toʻri, har qatlamga varaq'], ['plakat', 'Plakat · Galereya', '50 × 70 sm · tik yoki yotiq · faol qatlam']];
  let sig = '';
  const draw = () => {
    const k = ALB.k ?? 'hisobot', f = ALB.f ?? 'kvadrat', th = ALB.t ?? 'oq';
    const nOn = collectCards().filter(c => LAYERS.some(l => l.id === c.id) && albVariants(c.id as LayerId).length).length;
    // 01.12: yuklanayotgan va yuklanmagan qatlamlar koʻrinadi; yoqilmaganlari — bitta tugma bilan qoʻshiladi
    const st = cardStates(), load = [...st].filter(([, v]) => v === 'load').map(([id]) => id), bad = [...st].filter(([, v]) => v === 'err').map(([id]) => id);
    const off = allIds().filter(id => !isOn(id)), nLd = load.filter(id => albVariants(id).length).length, top = box.scrollTop;
    sig = [...st].map(([id, v]) => `${id}:${v}`).join() + `|${off.length}`;
    const seg = (lab: string, id: string, opts: [string, string][], cur: string, on: (v: string) => void) => h('div', { class: 'alb-row' }, h('span', { class: 't-small' }, tr(lab)),
      h('div', { class: 'seg sm', role: 'group', 'aria-label': tr(lab), id }, ...opts.map(([v, n]) => h('button', { type: 'button', 'aria-pressed': v === cur, onclick: () => { on(v); albSave(); draw(); } }, tr(n)))));
    box.replaceChildren(
      h('h2', {}, tr('Albom, hisobot va plakat')),
      h('p', { class: 't-small', id: 'albInfo' }, nLd ? tf('${n} ta qatlam tayyor, ${m} tasi yuklanmoqda — PDF yoki Chizmadon bosilsa, yuklanishi kutiladi.', { n: nOn, m: nLd })
        : nOn ? tf('${n} ta qatlam natijasi kiradi. Har qatlam xaritasi alohida olinadi.', { n: nOn }) : tr('Avval kamida bitta qatlamni yoqing — natijasi tayyor boʻlsin.')),
      bad.length ? h('p', { class: 't-small alb-bad', id: 'albBad' }, tf('Yuklanmadi: ${l}.', { l: bad.map(layerName).join(', ') }), ' ',
        h('button', { type: 'button', class: 'btn btn-sm', onclick: () => { bad.forEach(retry); } }, tr('Qayta urinish'))) : '',
      off.length ? h('button', { type: 'button', class: 'btn btn-sm alb-all', id: 'albAll', onclick: () => setAll(true) }, tf('Barcha qatlamlarni yoqish (yana ${n} ta)', { n: off.length })) : '',
      h('div', { class: 'alb-kinds', role: 'radiogroup', 'aria-label': tr('Hujjat turi') }, ...kinds.map(([v, n, d]) => h('button', { type: 'button', role: 'radio', 'aria-checked': v === k, 'data-k': v, class: 'alb-k', onclick: () => { ALB.k = v; albSave(); draw(); } }, h('b', {}, tr(n)), h('span', {}, tr(d))))),
      seg('Xarita ramkasi', 'albFrame', [['kvadrat', 'Kvadrat'], ['doira', 'Doira']], f, v => { ALB.f = v as 'doira' | 'kvadrat'; }),
      seg('Fon', 'albTheme', [['oq', 'Oq'], ['qora', 'Qora']], th, v => { ALB.t = v as 'oq' | 'qora'; }),
      k === 'plakat' ? seg('Varaq holati', 'albOrient', [['p', 'Tik (50 × 70)'], ['l', 'Yotiq (70 × 50)']], ALB.o ?? 'p', v => { ALB.o = v as 'p' | 'l'; }) : '',   // 25.11 (egasi): plakat faqat tik chiqardi
      stRows() ?? '',
      h('div', { class: 'alb-act' },
        h('button', { type: 'button', class: 'btn', onclick: close }, tr('Bekor qilish')),
        h('button', { type: 'button', class: 'btn', id: 'albPdf', disabled: !(nOn + nLd), onclick: () => { close(); void albom('pdf'); } }, 'PDF'),
        h('button', { type: 'button', class: 'btn btn-primary', id: 'albChz', disabled: !(nOn + nLd), onclick: () => { close(); void albom('chz'); } }, tr('Chizmadonga'))));
    box.scrollTop = top;
  };
  /** 16.11 (egasi): har boʻlimda albomga qaysi variant chiqishini tanlash */
  const stRows = (): HTMLElement | null => {
    const stt = cardStates(), rdy = new Set(collectCards().map(c => c.id));
    const ids = [...stt.keys()].filter(id => LAYERS.some(l => l.id === id) && (rdy.has(id) || stt.get(id) === 'load')); if (!ids.length) return null;
    const pick = (id: LayerId, v: string) => { ALB.st = { ...ALB.st, [id]: v }; albSave(); };
    const setOn = (id: LayerId, on: boolean) => { ALB.ex = on ? (ALB.ex ?? []).filter(x => x !== id) : [...new Set([...(ALB.ex ?? []), id])]; albSave(); draw(); };
    return h('div', { class: 'alb-st', id: 'albSt' }, h('span', { class: 't-small' }, tr('Koʻrinish')), ...ids.map(id => {
      const d = VIEW[id], cur = albSt(id), nm = tr(LAYERS.find(l => l.id === id)!.name), vs = albVariants(id), on = vs.length > 0;
      const tog = h('button', { type: 'button', class: 'alb-on', 'aria-pressed': on, 'data-on': id, onclick: () => setOn(id, !on) }, nm, stt.get(id) === 'load' ? h('em', { class: 'alb-ld' }, tr('Yuklanmoqda…')) : '');
      if (!on || !albStOk(id)) return h('div', { class: 'alb-st-r', 'data-l': id }, tog);
      // uslublar — bir nechtasi tanlanadi (har biri alohida varaq); oxirgisi oʻchirilsa — qatlam albomga chiqmaydi
      const dds = d.axes ? d.axes.map(([lb, o], i) => dropdown({ 'aria-label': `${nm} · ${tr(lb)}`, 'data-ax': String(i), onchange: v => { const p = albSt(id).split('|'); p[i] = v; pick(id, p.join('|')); } }, o.map(([k, n]) => ({ value: k, label: tr(n), selected: cur.split('|')[i] === k }))))
        : [h('div', { class: 'seg sm wrap', role: 'group', 'aria-label': nm }, ...d.styles!.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': vs.includes(k), 'data-st': k, onclick: () => {
            const nx = vs.includes(k) ? vs.filter(x => x !== k) : [...vs, k];
            if (!nx.length) { ALB.ms = { ...ALB.ms, [id]: [vs[0]] }; setOn(id, false); return; }
            ALB.ms = { ...ALB.ms, [id]: d.styles!.map(x => x[0]).filter(x => nx.includes(x)) }; albSave(); draw(); } }, tr(n))))];
      return h('div', { class: 'alb-st-r', 'data-l': id }, tog, h('div', { class: 'alb-st-d' }, ...dds));
    }));
  };
  const box = h('div', { class: 'alb', id: 'albDlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr('Albom, hisobot va plakat') });
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  function close(): void { document.removeEventListener('keydown', key); back.remove(); albSync = null; }
  back.addEventListener('click', e => { if (e.target === back) close(); });
  document.addEventListener('keydown', key);
  back.append(box); document.body.append(back); draw();
  // maʼlumot kelganda (yoki «Barcha qatlamlar» bosilganda) oyna oʻzi yangilanadi — faqat holat oʻzgargan boʻlsa
  albSync = () => { const st = cardStates(), now = [...st].map(([id, v]) => `${id}:${v}`).join() + `|${allIds().filter(id => !isOn(id)).length}`; if (now !== sig) draw(); };
  (box.querySelector('[aria-checked=true]') as HTMLElement | null)?.focus();
}
async function albom(out: 'pdf' | 'chz'): Promise<void> {
  if (repBusy) return;
  repBusy = true; renderRight();
  const miss = (await settle()).filter(id => albVariants(id).length);
  toast(tr('Albom tayyorlanmoqda…'));
  const keepOn = S.on.slice(), keepAct = S.act;
  try {
    const A = await import('./albom');
    // 01.12: varaqlar tartibi — qatlamlar roʻyxatidagidek (Yer → Iqlim → Muhit → Shahar → Biznes); avval ekrandagi tartib edi (faol qatlam birinchi)
    const ord = (id: string) => LAYERS.findIndex(l => l.id === id);
    const cards = collectCards().filter(c => LAYERS.some(l => l.id === c.id)).sort((a, b) => ord(a.id) - ord(b.id));
    // nishab — relyef kartasida, lekin xaritasi boshqa: yoqilgan boʻlsa alohida varaq; relyef oʻzi oʻchiq boʻlsa — faqat nishab
    { const ri = cards.findIndex(c => c.id === 'relyef'), t = D.ter.v?.s;
      if (ri >= 0 && t && isOn('nishab')) { const rc = cards[ri], L = LAYERS.find(l => l.id === 'nishab')!;
        cards.splice(isOn('relyef') ? ri + 1 : ri, isOn('relyef') ? 0 : 1, { ...rc, id: 'nishab', name: tr(L.name), color: L.color, big: `${fmt(t.slopeMean, 1)} %`, text: [tf('Nishab oʻrtacha ${a} %, keskin joylarda (90-persentil) ${b} %', { a: fmt(t.slopeMean, 1), b: fmt(t.slopeP90, 1) })], norms: [] }); } }
    await baseReady();
    const base0 = albomBase();
    const kind = ALB.k ?? 'hisobot', only = kind === 'plakat' ? cards.filter(c => c.id === (actId() ?? cards[0]?.id)) : cards.filter(c => albVariants(c.id as LayerId).length);
    const layers: import('./albom').AlbumLayer[] = [];
    const resetKeys = () => { heatKey = noiseKey = slopeKey = ''; isoKey = ''; gipsKey = ''; kadKey = ''; sunKey = ''; narxKey = ''; skKey = ''; };
    for (const c of only) for (const want of (kind === 'plakat' ? [albVariants(c.id as LayerId)[0] ?? V(c.id as LayerId).st] : albVariants(c.id as LayerId))) {
      const L = LAYERS.find(l => l.id === c.id)!;
      const cid = c.id as LayerId, keepV = S.v?.[cid], many = albVariants(cid).length > 1 && kind !== 'plakat';
      if (want !== V(cid).st) {   // 16.11: albom uchun tanlangan koʻrinish (vaqtincha), keyin ekrandagisi qaytariladi
        S.v = { ...S.v, [cid]: { ...keepV, st: want } }; resetKeys();
        if (cid === 'piyoda') { computeNet(); for (let i = 0; i < 160 && !(NM?.reach && NM.pers === pers()); i++) { computeNet(); await new Promise(r => setTimeout(r, 125)); } }
      }
      S.on = cid === 'relyef' ? keepOn.filter(x => x === 'relyef' || x === 'nishab') : [cid]; S.act = cid; paint();
      layers.push({ id: c.id, name: many ? `${c.name} · ${albStName(cid, want)}` : c.name, group: L.g, groupName: tr(GROUPS.find(g => g[0] === L.g)![1]), color: c.color, big: c.big, text: c.text, norms: c.norms, src: c.src, beta: c.beta, map: null, legend: albomLegend(cid) ?? collectLegends(), ov: albomOverlay(cid, base0) });
      if (S.v?.[cid] !== keepV) { const nv = { ...S.v }; if (keepV) nv[cid] = keepV; else delete nv[cid]; S.v = nv; resetKeys(); if (cid === 'piyoda') computeNet(); }
    }
    S.on = keepOn; S.act = keepAct; paint();
    const addr = D.addr.st === 'ok' ? D.addr.v! : `${S.c[1].toFixed(5)}, ${S.c[0].toFixed(5)}`, date = new Date().toISOString().slice(0, 10);
    const I: import('./albom').AlbumInput = {
      addr, coords: `${S.c[1].toFixed(4)}° N · ${S.c[0].toFixed(4)}° E`, radius: S.r, date, city: cityName(), layers, overview: null, base: base0,
      theme: ALB.t ?? 'oq', frame: ALB.f ?? 'kvadrat', spanM: base0.span,
      L: { kicker: tr('Hudud tahlili'), summary: tr('Qisqa xulosa'), summaryLead: tf('${r} m radiusdagi hudud — har qatlamning asosiy koʻrsatkichi va meʼyorlarga muvofiqligi.', { r: S.r }), layer: tr('Qatlam'), value: tr('Koʻrsatkich'), norm: tr('Meʼyor boʻyicha'), source: tr('Manba'), method: tr('Usul'), normsOk: tr('Meʼyorda'), north: tr('Sh'), author: tr('Muallif'), page: tr('Varaq'), layers: tr('qatlam'), org: 'Archemistry Lab', sources: '', note: tr('Avtomatik hisobot: ochiq maʼlumotlar va modellar; beta qatlamlar — taxminiy, joyida tekshiring.'),
        contents: tr('Mundarija'), srcTitle: tr('Manbalar va usul'), base: tr('Fon xarita: binolar, koʻchalar, yashil hudud va suv — © OpenStreetMap hissachilari (ODbL).'), beta: tr('beta — model yoki toʻliq boʻlmagan ochiq maʼlumot: natija taxminiy, joyida tekshiring.') },
    };
    const pages = kind === 'hisobot' ? A.shortReport(I) : kind === 'albom' ? A.swissSheets(I) : [A.galleryPoster(I, layers[0] ?? null, ALB.o === 'l')];
    { const w = window as unknown as { __joyAlb?: unknown }; if (w.__joyAlb) w.__joyAlb = pages; }   // e2e: varaqlarni tekshirish uchun (faqat test belgisi qoʻyilganda)
    const fname = `joy-${kind}-${S.c[1].toFixed(4)}-${S.c[0].toFixed(4)}`;
    if (out === 'pdf') { const { svgPdf } = await import('../ui/pdf'); await svgPdf(pages.map(p => ({ svg: p.svg, widthMm: p.w, heightMm: p.h })), `${fname}.pdf`, pages.length > 1 ? 'joy.passport.all' : 'joy.passport'); }   // E3
    else {
      const items = pages.map(p => ({ name: `${p.name} · ${addr}`, kind: 'sheet' as const, svg: chzInner(p.svg), vb: [0, 0, p.w, p.h] as [number, number, number, number], w: p.w, h: p.h }));
      const { sendSheet } = await import('../ui/chzsend');
      const r = await sendSheet({ ...items[0], name: `${tr(kind === 'hisobot' ? 'Qisqa hisobot' : kind === 'albom' ? 'Albom varaqlari' : 'Plakat · Galereya')} · ${addr}`, more: items.slice(1) }, S.c);
      if (r === false) toast(tr('Brauzer xotirasi toʻla — varaq uzatilmadi'));
    }
    if (miss.length) toast(tf('Albomga kirmadi (yuklanmadi): ${l}', { l: miss.map(layerName).join(', ') }));
  } catch (e) { S.on = keepOn; S.act = keepAct; paint(); toast(`${tr('Albom tayyorlanmadi')}: ${(e as Error).message}`); }
  finally { repBusy = false; renderRight(); }
}
/** Albom xaritasi uchun OSM fon maʼlumoti tayyor boʻlsin (binolar, koʻchalar) */
async function baseReady(): Promise<void> {
  const key = `${S.c.join()}|${S.r + 100}`;
  for (let i = 0; i < 240 && axBundle?.key !== key; i++) { if (!axBusy) void needCtx(); await new Promise(r => setTimeout(r, 250)); }
}
function albomBase(): import('./albomMap').MapBase {
  const fr = geoFrame(S.c), span = 2 * (S.r + 100) * 0.97, H = span / 2 * 1.05, o = axBundle?.b?.osm;
  const L = (r: LngLat[]) => r.map(p => fr.toLocal(p) as XY), inBox = (pts: XY[]) => pts.some(p => Math.abs(p[0]) < H && Math.abs(p[1]) < H);
  const rings = (a: { rings: LngLat[][] }[] | undefined) => (a ?? []).flatMap(x => x.rings.slice(0, 1).map(L)).filter(inBox);
  return {
    bld: rings(o?.buildings), water: rings(o?.water), green: rings(o?.green),
    roads: (o?.roads ?? []).filter(r => r.cls !== 'footway' && r.cls !== 'path' && r.cls !== 'steps').map(r => ({ pts: L(r.pts), w: Math.max(3, r.w), major: /^(motorway|trunk|primary|secondary)/.test(r.cls) })).filter(r => inBox(r.pts)),
    site: S.site ? L(S.site) : null, R: S.r, span,
  };
}
/** Albom rastri (16.11): f(x, y) → rang, 1024 px, doiradan biroz kengroq (vektor kesim aniq chetga yetadi, ichkarida boʻshliq qolmaydi) */
function albRas(f: (x: number, y: number) => string | null, alpha: number | ((x: number, y: number) => number) = 220, px = 1024, E = S.r * 1.04): import('./albomMap').Raster {
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  const cx = cv.getContext('2d')!, img = cx.createImageData(px, px), k = 2 * E / px;
  for (let r = 0; r < px; r++) for (let q = 0; q < px; q++) {
    const x = -E + (q + 0.5) * k, y = E - (r + 0.5) * k; if (x * x + y * y > E * E) continue;
    const c = f(x, y); if (!c) continue; const o = (r * px + q) * 4;
    img.data[o] = parseInt(c.slice(1, 3), 16); img.data[o + 1] = parseInt(c.slice(3, 5), 16); img.data[o + 2] = parseInt(c.slice(5, 7), 16); img.data[o + 3] = Math.round(typeof alpha === 'number' ? alpha : alpha(x, y));
  }
  cx.putImageData(img, 0, 0);
  return { url: cv.toDataURL(), x0: -E, y0: -E, x1: E, y1: E };
}
/** Albom uchun piyoda yoʻli: markazdan nuqtagacha tarmoq boʻylab (koʻchalardan burilib) — sssp oʻtmishdoshlari orqali */
function albRoute(net: Net, Dd: Float64Array, P: Int32Array, to: XY): { pts: XY[]; d: number } | null {
  const s = snapNet(net, to, 250); if (!s) return null;
  let best = -1, bd = Infinity; for (const v of net.segs[s.seg]) { const d = Dd[v] + Math.hypot(net.xy[v][0] - s.q[0], net.xy[v][1] - s.q[1]); if (d < bd) { bd = d; best = v; } }
  if (best < 0 || !Number.isFinite(bd)) return null;
  const pts: XY[] = [to, s.q as XY]; let v = best, guard = 0;
  while (v >= 0 && guard++ < 5000) { pts.push(net.xy[v] as XY); v = P[v]; }
  const c0 = snapNet(net, [0, 0], 250); if (c0) pts.push(c0.q as XY); pts.push([0, 0]);
  return { pts: pts.reverse(), d: bd + s.d + (c0?.d ?? 0) };
}
/** Har qatlamning albomdagi grafikasi (16.11 qayta: ekrandagi uslubga mos, silliq rastr, faqat tahlil doirasi ichida) */
function albomOverlay(id: LayerId, B: import('./albomMap').MapBase): import('./albomMap').Overlay {
  const fr = geoFrame(S.c), toL = (p: LngLat) => fr.toLocal(p) as XY;
  const ras = (im: { url: string; coords: [number, number][] }, op = 1, circle?: number) => { const nw = toL(im.coords[0] as LngLat), se = toL(im.coords[2] as LngLat); return { url: im.url, x0: nw[0], y0: se[1], x1: se[0], y1: nw[1], op, circle }; };
  const nm = NM, half = B.span / 2, R = S.r;
  switch (id) {
    case 'relyef': {
      const t = D.ter.v; if (!t) return {};
      const g = t.g, off = ctrOff(g.center), st = V('relyef').st, rng = Math.max(1, g.max - g.min), pal = VIEW.relyef.pals![V('relyef').p][1];
      const hAt = (x: number, y: number) => bilinear(g.h, g.n, g.step, x + off[0], y + off[1]);
      const rs = st === 'gips' ? albRas((x, y) => { const v = hAt(x, y); return Number.isNaN(v) ? null : rampColor(pal, (v - g.min) / rng); }, 215, 640)
        : albRas((x, y) => { const v = hAt(x, y); if (Number.isNaN(v)) return null; const tt = (v - g.min) / rng; return `#${[236 - tt * 60, 226 - tt * 80, 204 - tt * 95].map(q => Math.round(q).toString(16).padStart(2, '0')).join('')}`; }, 160, 640);
      if (st === 'soya') return { quiet: true, rasters: [rs] };
      // 16.11 (haqiqiy maʼlumotda): DEM shovqini mayda halqalar beradi — 3×3 tekislash (2 marta) va yirikroq qadam
      const sp = [0.5, 1, 2, 5, 10, 20].find(v => rng / v <= 14) ?? 20, lv: number[] = [];
      for (let v = Math.ceil(g.min / sp) * sp; v <= g.max; v += sp) lv.push(v);
      let hs = Float32Array.from(g.h);
      for (let it = 0; it < 2; it++) { const o2 = new Float32Array(hs.length); for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) { let a = 0, c = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= g.n || jj >= g.n) continue; const v = hs[jj * g.n + ii]; if (Number.isFinite(v)) { a += v; c++; } } o2[j * g.n + i] = c ? a / c : NaN; } hs = o2; }
      const lines = isolines(hs, g.n, g.step, lv).filter(L => L.segs.length).map(L => ({ pts: [] as XY[], multi: joinSegs(L.segs).filter(l => l.length > 6).map(l => l.map(([x, y]) => [x - off[0], y - off[1]] as XY)), w: Math.round(L.lv / sp) % 5 === 0 ? 0.42 : 0.2, col: '#7a5a3c', op: 0.85 }));
      return { quiet: true, rasters: [rs], lines };
    }
    case 'nishab': { const t = D.ter.v; return t ? { quiet: true, rasters: [ras(slopeImage(t.g, R + 30), 0.9)] } : {}; }
    case 'issiqlik': {
      const g = D.lst.v; if (!g) return {}; const mu = lstMean(g), st = V('issiqlik').st, at = (x: number, y: number) => bilinear(g.v, g.n, g.step, x, y);
      if (st === 'binolar' || st === 'kochalar' || st === 'geks') return { quiet: true, rasters: [ras(heatImage(g, st, true), 0.9)] };
      const col = st === 'jurnal' ? (v: number) => (Math.abs(v - mu) < 0.5 ? null : heatCol(v - mu)) : st === 'doglar' ? (v: number) => (v - mu < 1 ? '#0d1627' : rampColor(['#f6b27c', '#e8743b', '#c4381f', '#7a160c'], Math.min(1, (v - mu - 1) / 3))) : (v: number) => heatCol(v - mu);
      return { quiet: true, bldLine: true, rasters: [albRas((x, y) => { const v = at(x, y); return Number.isNaN(v) ? null : col(v); }, st === 'doglar' ? 235 : 205, 720)] };
    }
    case 'shovqin': {
      const g = nm?.noise; if (!g) return {}; const st = V('shovqin').st;
      if (st === 'nyc') return { quiet: true, rasters: [ras(noiseNycImage(g, true), 1)] };
      if (st === 'nuqta') { const pitch = Math.max(5, Math.min(S.r, g.R) / 75); return { quiet: true, rasters: [albRas((x, y) => { const cx = (Math.floor(x / pitch) + 0.5) * pitch, cy = (Math.floor(y / pitch) + 0.5) * pitch, v = bilinear(g.v, g.n, g.step, cx, cy); if (Number.isNaN(v)) return null; const bi = NOISE_BINS.findIndex(([t]) => v < t); return Math.hypot(x - cx, y - cy) <= NOISE_DOT_R[bi < 0 ? NOISE_BINS.length - 1 : bi] * pitch ? noiseCol(v) : null; }, 235)] }; }
      const rs = albRas((x, y) => { const v = bilinear(g.v, g.n, g.step, x, y); return Number.isNaN(v) || (st === '65' && v < 65) ? null : noiseCol(v); }, st === 'kontur' ? 70 : 205);
      if (st !== 'kontur') return { quiet: true, rasters: [rs] };
      return { quiet: true, rasters: [rs], lines: isolines(g.v, g.n, g.step, [50, 55, 60, 65, 70, 75]).map(L => ({ pts: [] as XY[], multi: joinSegs(L.segs) as XY[][], w: L.lv === 65 ? 0.45 : 0.22, col: noiseCol(L.lv + 0.1), op: 1 })) };
    }
    case 'quyosh': {
      // 16.11 (egasi): bino, soya va ochiq joy aralashib ketmasin — yer rangi silliq, binolar ustidan bir xil kulrang; lahzalik soya chizilmaydi
      const sm = SM; if (!sm?.hours) return {};
      const v = new Float32Array(sm.n * sm.n).fill(NaN); sm.idx.forEach((o, i) => { v[o] = sm.hours![i]; });
      const col = sunCol(sm.hours!);
      return { quiet: true, bldTop: true, rasters: [albRas((x, y) => { const h0 = bilinear(v, sm.n, sm.step, x, y); return Number.isNaN(h0) ? null : col(h0); }, 230)] };
    }
    case 'piyoda': {
      if (!nm?.reach) return {};
      const all = nm.pers === 'hammasi', dq = !all && walkMode() === 'daqiqa', sp = WALK * (PERSONA[nm.pers ?? 'yosh']?.v ?? 5) / 5, Dd = nm.reach.D;
      const nb = all ? PERSONA_ALL.length : dq ? 16 : 3, by: XY[][][] = Array.from({ length: nb }, () => []);
      nm.net.segs.forEach(([a, b], s2) => { const k = dq ? (nm.reach!.seg[s2] >= 0 ? Math.min(15, Math.floor(Math.max(Dd[a], Dd[b]) / sp)) : -1) : nm.reach!.seg[s2]; if (k >= 0 && k < nb) by[k].push([nm.net.xy[a] as XY, nm.net.xy[b] as XY]); });
      if (all) return { lines: PERSONA_ALL.map((p, k) => ({ pts: [] as XY[], multi: by[k], w: 0.85, col: p.col, op: 1 })).reverse() };
      if (dq) return { quiet: true, lines: by.map((m, k) => ({ pts: [] as XY[], multi: m, w: 0.85, col: rampColor(WALK_MIN_PAL, k / 15), op: 1 })).reverse() };
      return { lines: ([[2, '#c9c4f3', 0.55], [1, '#8a82e0', 0.8], [0, '#3f3a9e', 1.15]] as const).map(([k, col, w]) => ({ pts: [] as XY[], multi: by[k], w, col, op: 1 })) };
    }
    case 'oqim': {
      // 16.11 (egasi): rang oqimga qarab aniq oʻzgarsin — och sariqdan toʻq binafshagacha, qalinlik ham oshadi
      if (!nm?.flow) return {};
      const st = V('oqim').st, NB = 6, bins: XY[][][] = Array.from({ length: NB }, () => []);
      nm.net.segs.forEach(([a, b], s2) => { const f = nm.flow![s2]; if (f >= 0.06) bins[Math.min(NB - 1, Math.floor(f * NB))].push([nm.net.xy[a] as XY, nm.net.xy[b] as XY]); });
      if (st === 'dasta') return { quiet: true, lines: bins.map((m, k) => ({ pts: [] as XY[], multi: m, w: 0.25 + k * 0.16, col: '#5b1f8a', op: 0.18 + k * 0.16 })) };
      const lines = bins.map((m, k) => ({ pts: [] as XY[], multi: m, w: 0.3 + k * 0.32, col: rampColor(FLOW_PAL, k / (NB - 1)), op: 0.95 }));
      if (st === 'nur') return { quiet: true, lines: [...bins.map((m, k) => ({ pts: [] as XY[], multi: m, w: 1.2 + k * 0.9, col: rampColor(FLOW_PAL, k / (NB - 1)), op: 0.12 + k * 0.03 })), ...lines] };
      return { quiet: true, lines };
    }
    case 'xizmat': {
      // 16.11 (egasi): eng yaqin obyektgacha — toʻgʻri chiziq emas, piyoda yoʻli (koʻchalar boʻylab)
      const ps = (D.poi.v?.pois ?? []).filter(p => SVC_KINDS.includes(p.kind)).map(p => ({ p, xy: toL(p.at) })).filter(q => Math.abs(q.xy[0]) < half && Math.abs(q.xy[1]) < half);
      const dots = ps.map(q => ({ x: q.xy[0], y: q.xy[1], r: 1.05, col: SVC_COL[q.p.kind], op: Math.hypot(q.xy[0], q.xy[1]) <= R ? 1 : 0.45 }));
      const lines: NonNullable<import('./albomMap').Overlay['lines']> = [], labels: NonNullable<import('./albomMap').Overlay['labels']> = [];
      const net = (nm ?? netModels())?.net, sp0 = net ? sssp(net, [[0, 0]], R * 3) : null;
      for (const k of SVC_KINDS) {
        let best: { xy: XY; pts: XY[] | null; d: number } | null = null;
        for (const q of ps) {
          if (q.p.kind !== k) continue;
          const r = net && sp0 ? albRoute(net, sp0.D, sp0.P, q.xy) : null, d = r ? r.d : Math.hypot(q.xy[0], q.xy[1]) * 1.3;
          if (!best || d < best.d) best = { xy: q.xy, pts: r?.pts ?? null, d };
        }
        if (!best || best.d > R * 1.6) continue;
        lines.push(best.pts ? { pts: best.pts, w: 0.55, col: SVC_COL[k], op: 1, halo: 0.35 } : { pts: [[0, 0], best.xy], w: 0.3, col: SVC_COL[k], op: 0.8, dash: '1 1' });
        labels.push({ x: best.xy[0], y: best.xy[1], t: `${tr(SVC_SHORT[k])} · ${fmt(best.d)} m`, col: SVC_COL[k] });
      }
      return { quiet: true, dots, lines, labels };
    }
    case 'yuza': { const y = yuzaNow(); return y ? { quiet: true, rasters: [ras({ url: y.url, coords: y.coords }, 0.85)] } : {}; }
    case 'uylar': {
      // 16.11 (egasi): aholi zichligi silliq sirt (50 m kataklar bilinear) — bosqichli piksellar yoʻq
      const st = V('uylar').st, kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132;
      const surf = (val: (x: number, y: number) => number, col: (v: number) => string | null, step: number) => {
        const E = R * 1.08, n = Math.ceil(2 * E / step) + 1, g = new Float32Array(n * n), c0 = (n - 1) / 2;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g[j * n + i] = val((i - c0) * step, (j - c0) * step);
        return albRas((x, y) => { const v = bilinear(g, n, step, x, y); return Number.isNaN(v) ? null : col(v); }, 225);
      };
      if (!inTash(S.c)) { const pw = POP.key === popKey() ? POP.v : undefined; return pw ? { quiet: true, rasters: [surf((x, y) => popDens(pw, S.c[0] + x / kx, S.c[1] + y / ky), ghsCol, 90)] } : {}; }
      const g = KAD.v; if (!g) return {};
      if (st !== 'aholi') return { quiet: true, rasters: [ras(kadImage(g, st, 1024), 0.92)] };
      return { quiet: true, rasters: [surf((x, y) => { const o = kadCell(g, S.c[0] + x / kx, S.c[1] + y / ky); return o < 0 ? 0 : g.aholi[o] / KAD_CELL_HA; }, densCol, 50)] };
    }
    case 'boshreja': {
      const zs = D.gp.v?.zones ?? [], st = V('boshreja').st as GpStyle, rg = (z: GpZone) => z.polys.flatMap(poly => poly.map(r => r.map(toL)));
      // xaritadagidek (C varianti): hammasi — xira kontur, doira ichi — rangli va kesilgan
      const cut = (z: GpZone) => clipCircle(z.polys, S.c, S.r).flatMap(poly => poly.map(r => r.map(toL)));
      return { quiet: true, polys: [...zs.map(z => ({ rings: rg(z), fill: '#ffffff', op: 0, stroke: '#8a847b', sw: 0.05 })),
        ...zs.filter(z => !z.street).map(z => ({ rings: cut(z), fill: zoneCol(z, st), op: 0.55, stroke: '#ffffff', sw: 0.08 })),
        ...zs.filter(z => z.street).map(z => ({ rings: cut(z), fill: '#e60000', op: 0.1, stroke: '#e60000', sw: 0.3 }))].filter(p => p.rings.length) };
    }
    case 'uchastka': {
      const ps = D.kd.v?.parcels ?? [], st = V('uchastka').st as KdStyle, kontur = st === 'kontur';
      const rg = (pl: LngLat[][][]) => pl.flatMap(poly => poly.map(r => r.map(toL)));
      return { quiet: true, polys: [...ps.map(p => ({ rings: rg(p.polys), fill: '#ffffff', op: 0, stroke: '#8a847b', sw: 0.04 })),
        ...ps.map(p => ({ rings: rg(clipCircle(p.polys, S.c, S.r)), fill: kontur ? '#ffffff' : parcelCol(p, st), op: kontur ? 0 : 0.5, stroke: '#3c3732', sw: 0.06 }))].filter(p => p.rings.length) };
    }
    case 'narx': {
      const d = D.narx.v; if (!d) return {};
      const k = katOf(V('narx').st), pk = V('narx').st.split('|')[3] === 'plakat', dp = narxDp(k);
      const polys = narxPolysFine(d, k, p => toL(p) as [number, number], half * 1.2), fine = polys.some(p => p.fine), byC = new Map<string, XY[][]>();
      const key = (pl: (typeof polys)[number]) => `${pk ? (pl.empty ? '#14151d' : NIGHT_PAL[NARX_PAL.indexOf(pl.col)] ?? pl.col) : pl.col}|${pl.fine ? 1 : 0}`;
      for (const pl of polys) (byC.get(key(pl)) ?? byC.set(key(pl), []).get(key(pl))!).push(pl.pts as XY[]);
      // narx yozuvi: 500 m kataklar boʻlsa — ularning markazida (doira ichida), aks holda — asosiy kataklar chaqiriqlari
      const ctr = (pts: [number, number][]) => [pts.slice(0, 6).reduce((a, p) => a + p[0], 0) / 6, pts.slice(0, 6).reduce((a, p) => a + p[1], 0) / 6] as XY;
      const marks = fine ? polys.filter(p => p.fine && Math.hypot(...ctr(p.pts)) <= R * 0.95).map(p => { const c = ctr(p.pts); return { x: c[0] - 14, y: c[1], t: `${fmt(p.m!, dp)} $`, col: pk ? '#c49a45' : '#47250e' }; })
        : narxCallouts(d, k, S.c, R * 1.4).map(x => { const xy = toL(x.at); return { x: xy[0], y: xy[1], t: `${fmt(x.m, dp)} $`, col: pk ? '#c49a45' : '#47250e' }; });
      return { quiet: true, polys: [...byC].map(([kk, rings]) => { const [c, f] = kk.split('|'); return { rings, fill: c, op: f === '1' ? 0.95 : fine ? 0.55 : 0.85, stroke: pk ? '#3a3c52' : '#ffffff', sw: f === '1' ? 0.25 : 0.35 }; }), labels: marks };
    }
    case 'raqobat': return { quiet: true, dots: (D.comp.v ?? []).map(c => { const xy = toL(c.at); return { x: xy[0], y: xy[1], r: 1.4, col: '#7a5a3c', op: c.d <= R ? 1 : 0.4, halo: c.d <= R ? 60 : 0 }; }) };
    case 'skaner': {
      // 16.11: ijtimoiy skaner — har bino oʻz rangida (ekrandagi kabi)
      const sk = SK; if (!sk) return {};
      const zaif = V('skaner').st === 'zaif', byC = new Map<string, XY[][]>();
      sk.res.b.forEach((b, i) => { const c = zaif ? (b.s[b.weak] >= 100 ? '#dedbd4' : SK_COL[SK_DIMS[b.weak].id]) : skColor(b.comp); (byC.get(c) ?? byC.set(c, []).get(c)!).push(sk.rings[i].map(toL)); });
      return { quiet: true, polys: [...byC].map(([c, rings]) => ({ rings, fill: c, op: 0.95, stroke: '#ffffff', sw: 0.06 })) };
    }
    case 'izovist': {
      const X = IX; if (!X) return {};
      const L2 = (p: P2) => toL(X.fr.toGeo(p) as LngLat);
      if (izMode() === 'maydon') return VG?.img ? { quiet: true, rasters: [ras(VG.img, 0.92)] } : {};
      const cur = izCur(), polys: NonNullable<import('./albomMap').Overlay['polys']> = [], lines: NonNullable<import('./albomMap').Overlay['lines']> = [], dots: NonNullable<import('./albomMap').Overlay['dots']> = [];
      if (izMode() === 'marshrut') {
        const tp = izTrailPolys(true).filter(p => p.length > 2).map(p => p.map(L2)); /* albomda butun yoʻl izi */ if (tp.length) polys.push({ rings: tp, fill: '#fde9c9', op: 0.55 });
        const r = S.iz?.route; if (r && r.length > 1) lines.push({ pts: r.map(toL), w: 0.6, col: '#e3242b', op: 1, dash: '1.6 1.2', halo: 0.3 });
      }
      if (cur?.iso.poly.length) polys.push({ rings: [cur.iso.poly.map(L2)], fill: IZ_COL, op: 0.8, stroke: '#e08600', sw: 0.25 });
      if (cur) { const o = L2(cur.at); dots.push({ x: o[0], y: o[1], r: 1.3, col: '#e3242b' }); }
      return { quiet: true, polys, lines, dots };
    }
    case 'shamol': {
      // 16.11 (egasi, 2-tahrir: «siyrak, koʻp joy boʻsh — qalin, ranglarda»): butun doira teng qoplanadi.
      // «Tezlik» — yorqin tezlik maydoni (ekrandagi shkala) + oq oqim izlari; «Oqim chiziqlari» — tezlik rangidagi qalin izlar; «Faqat shamol guli» — strelka va gul
      const w = windV(); if (!w) return {};
      const st = V('shamol').st, dk = ALB.t === 'qora', Rw = R * 1.06, blds: XY[][] = [];
      for (const b of axBundle?.b.osm.buildings ?? []) { const r = b.rings[0]; if (!r?.length) continue; const L = r.map(toL); if (L.some(([x, y]) => Math.abs(x) < Rw && Math.abs(y) < Rw)) blds.push(L); }
      const deg = w.w.k * 22.5, from = deg * Math.PI / 180, dx = -Math.sin(from), dy = -Math.cos(from), nx = -dy, ny = dx, arr: XY[] = [];
      for (let t = -0.55; t <= 0.551; t += 0.05) { const o = R * 0.66 + Math.cos(t * 2.4) * R * 0.08; arr.push([dx * t * R * 1.25 + nx * o, dy * t * R * 1.25 + ny * o]); }
      const rose = roseSvg(w.w.petals).replace(/^<svg[^>]*>|<\/svg>$/g, ''), arrows = [{ pts: arr, col: dk ? '#ffffff' : '#16171a', w: 0.9 }];
      if (st === 'roza') return { quiet: true, arrows, rose };
      const sp = R / 42, ws = windStreaks(blds, deg, Rw, sp, sp * 1.7), g = ws.grid, NB = 5;
      const head: XY[][][] = Array.from({ length: NB }, () => []), tail: XY[][][] = Array.from({ length: NB }, () => []);
      for (const L of ws.lines) { const m = Math.max(1, Math.floor(L.pts.length * 0.45)), vv = L.v.reduce((a, b) => a + b, 0) / L.v.length, bi = Math.min(NB - 1, Math.floor(vv * NB)); tail[bi].push(L.pts.slice(0, m + 1)); head[bi].push(L.pts.slice(m)); }
      if (st === 'maydon') {
        const field = albRas((x, y) => { const v = bilinear(g.v, g.n, g.step, x, y); return Number.isNaN(v) ? null : rampColor(WIND_ALB_FIELD, Math.min(1, v)); }, 235, 640);
        return { bldTop: true, rasters: [field], arrows, rose,
          lines: [...tail.map((m, k) => ({ pts: [] as XY[], multi: m, w: 0.18 + k * 0.05, col: '#ffffff', op: 0.3 + k * 0.06, cap: 'butt' })), ...head.map((m, k) => ({ pts: [] as XY[], multi: m, w: 0.32 + k * 0.08, col: '#ffffff', op: 0.6 + k * 0.08 }))] };
      }
      const lp = dk ? WIND_LINE_DARK : WIND_LINE_PAL;
      return { quiet: true, bldTop: true, arrows, rose,
        lines: [...tail.map((m, k) => ({ pts: [] as XY[], multi: m, w: 0.3 + k * 0.1, col: rampColor(lp, 0.2 + 0.8 * k / (NB - 1)), op: 0.45, cap: 'butt' })), ...head.map((m, k) => ({ pts: [] as XY[], multi: m, w: 0.5 + k * 0.16, col: rampColor(lp, 0.2 + 0.8 * k / (NB - 1)), op: 0.95 }))] };
    }
    default: return {};
  }
}
/** Albom: odamlar oqimi (och sariq → toʻq binafsha) va shamol (oq-yashil → toʻq zumrad) shkalalari */
const FLOW_PAL = ['#fde7a6', '#f7b267', '#ee7a4a', '#d0434f', '#9c1f62', '#4b0f5e'];
const WIND_LINE_PAL = ['#9fd6c4', '#5bbf9f', '#2f9e80', '#147d64', '#0a5544'];
/** albom «Tezlik»: oq izlar har joyda koʻrinsin — eng tez qism ham toʻq (sariq-toʻq sariq), oq emas */
const WIND_ALB_FIELD = ['#13235e', '#1f4fa8', '#1f9e9a', '#3fae5a', '#c9b42a', '#d9701f'];
const WIND_LINE_DARK = ['#2c6e59', '#3f9a7b', '#5fc29d', '#93e0c1', '#d6fff0'];
/** Albom uchun maxsus shartli belgilar (ekrandagidan farq qiladigan qatlamlar) */
function albomLegend(id: LayerId): import('./report').RepLegend[] | null {
  if (id === 'relyef' && D.ter.v) {
    const g = D.ter.v.g, st = V('relyef').st, rng = Math.max(1, g.max - g.min), sp = [0.5, 1, 2, 5, 10, 20].find(v => rng / v <= 14) ?? 20, pal = VIEW.relyef.pals![V('relyef').p][1];
    const c = (tt: number) => (st === 'gips' ? rampColor(pal, tt) : `#${[236 - tt * 60, 226 - tt * 80, 204 - tt * 95].map(q => Math.round(q).toString(16).padStart(2, '0')).join('')}`);
    return [{ title: tr('Balandlik, m'), items: [[c(0), `${fmt(g.min)} m`], [c(0.5), `${fmt((g.min + g.max) / 2)} m`], [c(1), `${fmt(g.max)} m`], ...(st === 'soya' ? [] : [['#7a5a3c', tf('Gorizontallar: har ${a} m (qalin — ${b} m)', { a: fmt(sp, sp < 1 ? 1 : 0), b: fmt(sp * 5, sp < 1 ? 1 : 0) })] as [string, string]])] }];
  }
  if (id === 'nishab') return [{ title: tr('Nishab'), items: SLOPE_BINS.map(([, c, n]) => [c, tr(n)] as [string, string]) }];
  if (id === 'oqim' && V('oqim').st !== 'dasta') return [{ title: tr('Odamlar oqimi (model)'), items: FLOW_PAL.map((c, i) => [c, i === 0 ? tr('Past') : i === FLOW_PAL.length - 1 ? tr('Yuqori') : ''] as [string, string]) }];
  if (id === 'shamol' && V('shamol').st === 'maydon') return [{ title: `${tr('Shamol')} · ${tr('Tezlik')}`, items: WIND_ALB_FIELD.map((c, i) => [c, i === 0 ? tr('Past') : i === WIND_ALB_FIELD.length - 1 ? tr('Yuqori') : ''] as [string, string]) }];
  if (id === 'shamol') { const lp = ALB.t === 'qora' ? WIND_LINE_DARK : WIND_LINE_PAL; return [{ title: `${tr('Shamol')} · ${tr('Tezlik')}`, items: lp.map((c, i) => [c, i === 0 ? tr('Past') : i === lp.length - 1 ? tr('Yuqori') : ''] as [string, string]) }]; }
  if (id === 'piyoda' && NM?.pers !== 'hammasi' && walkMode() === 'daqiqa') return [{ title: tr('Markazdan yurish, daqiqa'), items: [[rampColor(WALK_MIN_PAL, 0), '0'], [rampColor(WALK_MIN_PAL, 5 / 15), tr('5 daq')], [rampColor(WALK_MIN_PAL, 10 / 15), tr('10 daq')], [rampColor(WALK_MIN_PAL, 1), `≥ ${tr('15 daq')}`]] }];
  if (id === 'xizmat') return [{ title: tr('Eng yaqin obyektgacha piyoda yoʻl'), items: SVC_KINDS.map(k => [SVC_COL[k], tr(SVC_SHORT[k])] as [string, string]) }];
  return null;
}
/* ---------------- C: joy pasporti hisoboti (A3) ---------------- */
let repBusy = false;
/** Xarita surati: doira kvadratga sigʻadigan qilib, keyin kamera qaytariladi */
async function captureMap(): Promise<{ url: string; mPerMm: number; side: number } | null> {
  const m = map; if (!m) return null;
  const cam = { center: m.getCenter(), zoom: m.getZoom(), bearing: m.getBearing(), pitch: m.getPitch() };
  const cv = m.getCanvas(), dpr = cv.width / cv.clientWidth, side = Math.min(cv.clientWidth, cv.clientHeight) - 24;
  // 01.12: MapLibre zoom 0 da dunyo 512 CSS px — 78 271,517 m/px. Avval 156 543 (256 px plitka) olinardi: xarita 2 baravar yaqin
  //        (doira sigʻmasdi), masshtab chizigʻi esa 2 baravar katta masofani koʻrsatardi
  const span = S.r * 2.3, z = Math.log2(78271.517 * Math.cos(S.c[1] * Math.PI / 180) * side / span);
  m.jumpTo({ center: S.c as [number, number], zoom: Math.min(19, z), bearing: 0, pitch: 0 });
  await new Promise<void>(res => { const t = setTimeout(res, 8000); m.once('idle', () => { clearTimeout(t); res(); }); });
  const url = await new Promise<string>(res => { m.once('render', () => {
    const W = Math.round(side * dpr), out = document.createElement('canvas'), k = Math.min(1, 1800 / W); out.width = out.height = Math.round(W * k);
    const g = out.getContext('2d')!; g.fillStyle = '#ffffff'; g.fillRect(0, 0, out.width, out.height);
    g.drawImage(cv, Math.round((cv.width - W) / 2), Math.round((cv.height - W) / 2), W, W, 0, 0, out.width, out.height);
    try { res(out.toDataURL('image/jpeg', 0.86)); } catch { res(''); }
  }); m.triggerRepaint(); });
  m.jumpTo(cam);
  const mPerPx = 78271.517 * Math.cos(S.c[1] * Math.PI / 180) / 2 ** Math.min(19, z);
  return url ? { url, mPerMm: 0, side: side * mPerPx } : null;
}
/** Ekrandagi pasport kartalari → hisobot maʼlumoti (ekran bilan bir xil matn va til) */
function collectCards(): import('./report').RepCard[] {
  return [...right.querySelectorAll<HTMLElement>('.joy-card[data-card]')].map(el => {
    const sub = el.querySelector('.sub'), txt = (n: Element | null | undefined) => (n?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const norms = [...el.querySelectorAll('.joy-norm li')].map(li => {
      const st = (li as HTMLElement).dataset.st ?? '', ok = li.classList.contains('ok') || st === 'ok', warn = li.classList.contains('warn') || /^(far|none)$/.test(st);
      if (li.classList.contains('joy-svc')) { const k = txt(li.querySelector('.r1 span')), r2 = li.querySelector('.r2')?.cloneNode(true) as HTMLElement | undefined; r2?.querySelectorAll('button').forEach(x => x.remove()); return { k, v: txt(r2), lim: txt(li.querySelector('.r1')).replace(k, '').trim(), ok, warn }; }   // 16.11: xizmatlar qatori
      return { k: txt(li.querySelector('span')), v: txt(li.querySelector('b')), lim: txt(li.querySelector('em')), ok, warn };
    });
    const text: string[] = [];
    if (sub) { const c = sub.cloneNode(true) as HTMLElement; c.querySelectorAll('ul, .src, button, select, label, svg, .seg, .row, .jv, .joy-hint, .joy-izctl, .joy-izplay, .joy-izgr, .joy-izgl, [role=group]').forEach(x => x.remove()); /* 16.11: tugma va tanlovlar matni albomga tushmasin */ c.querySelectorAll('br').forEach(b => b.replaceWith('\n')); c.textContent!.split('\n').map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean).forEach(t => text.push(t)); }
    const chips = el.querySelectorAll('header .chip:not(.beta)');
    const lc = el.style.getPropertyValue('--lc');
    return { id: el.dataset.card!, name: txt(el.querySelector('header .nm')), color: lc || ACC, chip: txt(chips[chips.length - 1]), beta: !!el.querySelector('header .chip.beta'), big: txt(el.querySelector('.big')), text, norms, src: [...(sub?.querySelectorAll('.src') ?? [])].map(txt).join(' ') };
  }).filter(c => c.big && (c.big !== '—' || (c.id === 'narx' && !!D.narx.v)));   // 16.11: narx — oʻz katagida eʼlon kam boʻlsa ham xarita foydali
}
/** 24.11 (egasi: kichik ekranda barcha qatlamlar legendasi bitta katta oynada xaritani yopardi): xaritada faqat faol qatlam legendasi;
 *  «Hammasi» — barchasi, «—» — kichik tugmaga yigʻiladi (tanlov saqlanadi). Albom uchun DOM da hammasi qoladi (collectLegends). */
let lgMode: '' | 'all' | 'min' = (() => { try { const v = localStorage.getItem('joy-lg'); return v === 'all' || v === 'min' ? v : ''; } catch { return ''; } })();
function setLgMode(v: typeof lgMode): void { lgMode = v; try { localStorage.setItem('joy-lg', v); } catch { /* */ } paint(); }
function renderLegend(lg: HTMLElement[]): void {
  const act = actId(), shown = lgMode === 'all' ? lg : lg.filter(e => e.dataset.l === act), rest = lg.length - shown.length;
  for (const e of lg) e.classList.toggle('on', shown.includes(e));
  const bar = h('div', { class: 'lgbar' },
    lgMode === 'min' ? h('button', { type: 'button', class: 'lgb', onclick: () => setLgMode(''), title: tr('Shartli belgilarni koʻrsatish') }, tr('Shartli belgilar'), ` · ${lg.length}`)
      : [rest > 0 || lgMode === 'all' ? h('button', { type: 'button', class: 'lgb', onclick: () => setLgMode(lgMode === 'all' ? '' : 'all') }, lgMode === 'all' ? tr('Faqat faol qatlam') : tf('Hammasi (${n})', { n: lg.length })) : null,
        h('button', { type: 'button', class: 'lgb x', onclick: () => setLgMode('min'), title: tr('Shartli belgilarni yigʻish'), 'aria-label': tr('Shartli belgilarni yigʻish') }, '–')]);
  legend.classList.toggle('min', lgMode === 'min');
  legend.replaceChildren(...lg, bar); legend.hidden = !lg.length || (!shown.length && lgMode !== 'min' && !rest);
}
function collectLegends(): import('./report').RepLegend[] {
  return [...legend.querySelectorAll('.lg')].map(lg => ({ title: lg.querySelector('b')?.textContent ?? '', items: [...lg.querySelectorAll('span')].map(sp => {
    const i = sp.querySelector('i') as HTMLElement | null, st = i?.getAttribute('style') ?? '', m = /#[0-9a-f]{6}/i.exec(st);
    return [m ? m[0] : (i ? getComputedStyle(i).backgroundColor : '#999'), (sp.textContent ?? '').trim()] as [string, string];
  }) }));
}
async function report(kind: 'pdf' | 'svg' | 'chz'): Promise<void> {
  if (repBusy) return;
  repBusy = true; renderRight();
  await settle();   // 01.12: yuklanayotgan qatlam kartasi hisobotga kirmay qolardi
  toast(tr('Hisobot tayyorlanmoqda…'));
  try {
    const R = await import('./report');
    const shot = await captureMap().catch(() => null);
    const S0 = R.A3, mapS = S0[1] - 10 - 30 - 20 - 6 - 4;
    const w = isOn('shamol') ? windV() : undefined;
    const date = new Date().toISOString().slice(0, 10);
    const addr = D.addr.st === 'ok' ? D.addr.v! : `${S.c[1].toFixed(5)}, ${S.c[0].toFixed(5)}`;
    const inp: import('./report').RepInput = {
      kicker: tr('Joy pasporti'), title: addr, meta: `${S.c[1].toFixed(5)}, ${S.c[0].toFixed(5)} · ${S.r} m · ${tf('${m} daqiqa piyoda', { m: walkMin(S.r) })} · ${date}`,
      map: shot ? { url: shot.url, mPerMm: shot.side / mapS, rose: w ? roseSvg(w.w.petals).replace(/^<svg[^>]*>|<\/svg>$/g, '') : null, ringLabel: tf('${r} m · ${m} daqiqa piyoda', { r: S.r, m: walkMin(S.r) }) } : null,
      legends: collectLegends(), cards: collectCards(),
      stamp: { org: 'Archemistry Lab', service: tr('Joyshunos'), placeL: tr('Hudud'), place: `${addr} · ${S.c[1].toFixed(5)}, ${S.c[0].toFixed(5)}`, authorL: tr('Muallif'), dateL: tr('Sana'), date, sheetL: tr('Varaq'), srcL: tr('Manbalar'),
        sources: `${tr('© OpenStreetMap hissachilari · AWS Terrain Tiles · NASA GIBS / MODIS · ShNQ 2.07.01-23 · SanQvaN 0102-25')}${D.lst.v?.src === 'landsat' ? ' · USGS Landsat 8/9' : ''} · ${w?.src === 'era5' || w?.src === 'power' ? `${srcShort(w.src)}: ${srcAttr(w.src)}` : `EPW TMYx: ${srcAttr('epw')}`}`,
        note: tr('Avtomatik hisobot: ochiq maʼlumotlar va modellar; beta qatlamlar — taxminiy, joyida tekshiring.') },
      labels: { north: tr('Sh'), more: tr('Davomi keyingi varaqda →'), noMap: tr('Xarita surati olinmadi') },
    };
    const pages = R.passportSheets(inp, kind === 'chz');
    const name = `joy-pasporti-${S.c[1].toFixed(4)}-${S.c[0].toFixed(4)}`;
    if (kind === 'pdf') { const { svgPdf } = await import('../ui/pdf'); await svgPdf(pages.map(svg => ({ svg, widthMm: S0[0], heightMm: S0[1] })), `${name}.pdf`, pages.length > 1 ? 'joy.passport.all' : 'joy.passport'); }   // E3
    else if (kind === 'svg') save2(`${name}.svg`, new Blob([pages[0]], { type: 'image/svg+xml' }));
    else {
      // 05.12 (sinov 8): pasport «1/2 · Davomi keyingi varaqda» — 2-sahifa albomga oʻtmasdi; endi qolgan sahifalar ham (more)
      const { sendSheet } = await import('../ui/chzsend');
      const one = (i: number) => { const inner = pages[i].replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, ''), vh = +(/viewBox="0 0 [\d.]+ ([\d.]+)"/.exec(pages[i])?.[1] ?? S0[1]);
        return { name: `${tr('Joy pasporti')} · ${addr}${pages.length > 1 ? ` · ${i + 1}/${pages.length}` : ''}`, kind: 'sheet' as const, svg: inner, vb: [0, 0, S0[0], vh] as [number, number, number, number], w: S0[0], h: vh }; };
      if (await sendSheet({ ...one(0), ...(pages.length > 1 ? { more: pages.slice(1).map((_, i) => one(i + 1)) } : {}) }, S.c) === false) { toast(tr('Brauzer xotirasi toʻla — varaq uzatilmadi')); return; }
    }
  } catch (e) { toast(`${tr('Hisobot tayyorlanmadi')}: ${(e as Error).message}`); }
  finally { repBusy = false; renderRight(); }
}
let noiseKey = '', heatLKey = '', heatKey = '', sunKey = '', shadowKey = '';
/** Markazga nisbatan toʻr (n×n, qadam step, yarim kenglik R) → rasm; clip — shu radiusdan tashqari shaffof */
/** Shovqin «NYC» uslubi (13.11, kanvas 5b): silliq shovqin sirti, binolar toʻq kulrang — shovqin ochiq joy va hovlilarda koʻrinadi; faqat doira ichida */
/** Shovqin «Nuqtalar» (03.12, egasi: «siyrak emas, maydaroq — koʻzga qulay»): zich nuqta toʻri, daraja oshgani sari nuqta kattalashadi va toʻqlashadi; fon xarita nuqtalar orasidan oʻqiladi */
const NOISE_DOT_R = [0.15, 0.2, 0.26, 0.33, 0.4, 0.47];
function noiseDotImage(g: { n: number; step: number; v: Float32Array; R: number }): { url: string; coords: [number, number][] } {
  const clip = Math.min(S.r, g.R), pitch = Math.max(5, clip / 75), nc = Math.ceil(2 * clip / pitch), cell = Math.max(6, Math.min(12, Math.floor(1560 / nc))), px = nc * cell, k = px / (2 * clip);
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const cx = cv.getContext('2d')!;
  for (let r = 0; r < nc; r++) for (let q = 0; q < nc; q++) {
    const x = -clip + (q + 0.5) * pitch, y = clip - (r + 0.5) * pitch; if (Math.hypot(x, y) > clip - pitch * 0.3) continue;
    const v = bilinear(g.v, g.n, g.step, x, y); if (Number.isNaN(v)) continue;
    const bi = NOISE_BINS.findIndex(([t]) => v < t), i = bi < 0 ? NOISE_BINS.length - 1 : bi;
    cx.fillStyle = noiseCol(v); cx.beginPath(); cx.arc((x + clip) * k, (clip - y) * k, NOISE_DOT_R[i] * cell, 0, 2 * Math.PI); cx.fill();
  }
  const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132;
  return { url: cv.toDataURL(), coords: [[S.c[0] - clip / kx, S.c[1] + clip / ky], [S.c[0] + clip / kx, S.c[1] + clip / ky], [S.c[0] + clip / kx, S.c[1] - clip / ky], [S.c[0] - clip / kx, S.c[1] - clip / ky]] };
}
function noiseNycImage(g: { n: number; step: number; v: Float32Array; R: number }, withB: boolean): { url: string; coords: [number, number][] } {
  const clip = Math.min(S.r, g.R), px = 640, k = px / (2 * clip), cv = document.createElement('canvas'); cv.width = cv.height = px;
  const cx = cv.getContext('2d')!, img = cx.createImageData(px, px);
  for (let r = 0; r < px; r++) for (let q = 0; q < px; q++) {
    const x = -clip + (q + 0.5) / k, y = clip - (r + 0.5) / k, d = Math.hypot(x, y); if (d > clip) continue;
    const v = bilinear(g.v, g.n, g.step, x, y); if (Number.isNaN(v) || v < 50) continue; const c = noiseCol(v), o = (r * px + q) * 4;
    img.data[o] = parseInt(c.slice(1, 3), 16); img.data[o + 1] = parseInt(c.slice(3, 5), 16); img.data[o + 2] = parseInt(c.slice(5, 7), 16); img.data[o + 3] = Math.round(225 * Math.min(1, (clip - d) * k));
  }
  cx.putImageData(img, 0, 0);
  if (withB && axBundle) {
    const fr = geoFrame(S.c), P = (q: LngLat): [number, number] => { const [x, y] = fr.toLocal(q); return [(x + clip) * k, (clip - y) * k]; };
    cx.save(); cx.beginPath(); cx.arc(px / 2, px / 2, clip * k, 0, 2 * Math.PI); cx.clip(); cx.fillStyle = isDark() ? '#0f1012' : '#3d3d3f';
    for (const b of axBundle.b.osm.buildings) { cx.beginPath(); for (const rr of b.rings) rr.forEach((q, i) => { const [a, bb] = P(q); if (i) cx.lineTo(a, bb); else cx.moveTo(a, bb); }); cx.fill('evenodd'); }
    cx.restore();
  }
  const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132;
  return { url: cv.toDataURL(), coords: [[S.c[0] - clip / kx, S.c[1] + clip / ky], [S.c[0] + clip / kx, S.c[1] + clip / ky], [S.c[0] + clip / kx, S.c[1] - clip / ky], [S.c[0] - clip / kx, S.c[1] - clip / ky]] };
}
function gridImage(vals: Float32Array, n: number, step: number, R: number, col: (v: number) => string | null, alpha = 200, clip?: number): { url: string; coords: [number, number][] } {
  const cv = document.createElement('canvas'); cv.width = cv.height = n;
  const cx = cv.getContext('2d')!, img = cx.createImageData(n, n), c0 = (n - 1) / 2;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (clip != null && Math.hypot((i - c0) * step, (j - c0) * step) > clip) continue;
    const c = col(vals[j * n + i]); if (!c) continue; const o = ((n - 1 - j) * n + i) * 4;
    img.data[o] = parseInt(c.slice(1, 3), 16); img.data[o + 1] = parseInt(c.slice(3, 5), 16); img.data[o + 2] = parseInt(c.slice(5, 7), 16); img.data[o + 3] = alpha;
  }
  cx.putImageData(img, 0, 0);
  const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132, H = R + step / 2;
  return { url: cv.toDataURL(), coords: [[S.c[0] - H / kx, S.c[1] + H / ky], [S.c[0] + H / kx, S.c[1] + H / ky], [S.c[0] + H / kx, S.c[1] - H / ky], [S.c[0] - H / kx, S.c[1] - H / ky]] };
}
/** Silliq sirt (12.11): toʻr bilinear oʻqiladi, rasm faqat tahlil doirasi (clip) ichida — tashqarida hech narsa chizilmaydi; cheti 1 px yumshoq */
/** Tahlil markazi (S.c) setka markaziga nisbatan qayerda (m) — setka boshqa markazda olingan boʻlsa ham doira aniq S.c atrofida kesiladi */
function ctrOff(c: [number, number]): [number, number] { const kx = 111_320 * Math.cos(c[1] * Math.PI / 180); return [(S.c[0] - c[0]) * kx, (S.c[1] - c[1]) * 111_132]; }
function clipAt(line: [number, number][], off: [number, number], r: number): [number, number][][] {
  return clipLine(line.map(([x, y]) => [x - off[0], y - off[1]] as [number, number]), r).map(L => L.map(([x, y]) => [x + off[0], y + off[1]] as [number, number]));
}
function smoothImage(vals: Float32Array, n: number, step: number, clip: number, col: (v: number) => string | null, alpha: number | ((v: number) => number) = 200, px = 384, off: [number, number] = [0, 0]): { url: string; coords: [number, number][] } {
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  const cx = cv.getContext('2d')!, img = cx.createImageData(px, px), k = 2 * clip / px;
  for (let r = 0; r < px; r++) for (let q = 0; q < px; q++) {
    const x = -clip + (q + 0.5) * k, y = clip - (r + 0.5) * k, d = Math.hypot(x, y); if (d > clip) continue;
    const v = bilinear(vals, n, step, x + off[0], y + off[1]), c = col(v); if (!c) continue; const o = (r * px + q) * 4, edge = Math.min(1, (clip - d) / k);
    img.data[o] = parseInt(c.slice(1, 3), 16); img.data[o + 1] = parseInt(c.slice(3, 5), 16); img.data[o + 2] = parseInt(c.slice(5, 7), 16); img.data[o + 3] = Math.round((typeof alpha === 'number' ? alpha : alpha(v)) * edge);
  }
  cx.putImageData(img, 0, 0);
  const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132, H = clip;
  return { url: cv.toDataURL(), coords: [[S.c[0] - H / kx, S.c[1] + H / ky], [S.c[0] + H / kx, S.c[1] + H / ky], [S.c[0] + H / kx, S.c[1] - H / ky], [S.c[0] - H / kx, S.c[1] - H / ky]] };
}
/** Uylar va aholi rastri (13.11): har piksel — 50 m katak qiymati (kataklar koʻrinadi), faqat tahlil doirasi ichida */
function kadImage(g: KadGrid, st: string, px = 384): { url: string; coords: [number, number][] } {
  const clip = S.r, cv = document.createElement('canvas'); cv.width = cv.height = px;
  const cx = cv.getContext('2d')!, img = cx.createImageData(px, px), k = 2 * clip / px;
  const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132;
  for (let r = 0; r < px; r++) for (let q = 0; q < px; q++) {
    const x = -clip + (q + 0.5) * k, y = clip - (r + 0.5) * k, d = Math.hypot(x, y); if (d > clip) continue;
    const o = kadCell(g, S.c[0] + x / kx, S.c[1] + y / ky); if (o < 0) continue;
    const c = st === 'yosh' ? eraCol(g.yil[o], V('uylar').p === 1) : st === 'seysmik' ? seiCol(g.sq[o] >> 8) : densCol(g.aholi[o] / KAD_CELL_HA); if (!c) continue;
    const p = (r * px + q) * 4, edge = Math.min(1, (clip - d) / k);
    img.data[p] = parseInt(c.slice(1, 3), 16); img.data[p + 1] = parseInt(c.slice(3, 5), 16); img.data[p + 2] = parseInt(c.slice(5, 7), 16); img.data[p + 3] = Math.round(235 * edge);
  }
  cx.putImageData(img, 0, 0);
  return { url: cv.toDataURL(), coords: [[S.c[0] - clip / kx, S.c[1] + clip / ky], [S.c[0] + clip / kx, S.c[1] + clip / ky], [S.c[0] + clip / kx, S.c[1] - clip / ky], [S.c[0] - clip / kx, S.c[1] - clip / ky]] };
}
/** Geksagonlar: toʻr qiymatlari olti burchakli kataklarga (eni ≈ 4 toʻr qadami); rasm 512 px */
function hexImage(vals: Float32Array, n: number, step: number, R: number, col: (v: number) => string | null, alpha = 200, clip?: number): { url: string; coords: [number, number][] } {
  const P = 512, H = R + step / 2, k = P / (2 * H), cv = document.createElement('canvas'); cv.width = cv.height = P;
  const cx = cv.getContext('2d')!, c0 = (n - 1) / 2, hr = Math.max(step * 1.3, R / 16);
  cx.globalAlpha = alpha / 255;
  // 12.11 (egasi): hech narsa tahlil doirasidan tashqariga chiqmasin — chetdagi olti burchaklar doira boʻyicha kesiladi
  if (clip != null) { cx.beginPath(); cx.arc(H * k, H * k, clip * k, 0, Math.PI * 2); cx.clip(); }
  for (let row = 0, y = -R - hr; y <= R + hr; y += hr * 1.5, row++) for (let x = -R - hr + (row % 2) * hr * 0.866; x <= R + hr; x += hr * 1.732) {
    if (clip != null && Math.hypot(x, y) > clip + hr) continue;
    const i = Math.round(x / step + c0), j = Math.round(y / step + c0); if (i < 0 || j < 0 || i >= n || j >= n) continue;
    const c = col(vals[j * n + i]); if (!c) continue;
    cx.fillStyle = c; cx.beginPath();
    for (let a = 0; a < 6; a++) { const t = a * Math.PI / 3 + Math.PI / 6; cx.lineTo((x + Math.cos(t) * hr * 0.94 + H) * k, (H - (y + Math.sin(t) * hr * 0.94)) * k); }
    cx.closePath(); cx.fill();
  }
  const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132;
  return { url: cv.toDataURL(), coords: [[S.c[0] - H / kx, S.c[1] + H / ky], [S.c[0] + H / kx, S.c[1] + H / ky], [S.c[0] + H / kx, S.c[1] - H / ky], [S.c[0] - H / kx, S.c[1] - H / ky]] };
}
/** Soyalar rasmi: r doirasi ichida, ~1 m piksel (koʻpi bilan 2048) */
function shadowImage(prisms: Prism[], alt: number, az: number, r: number): { url: string; coords: [number, number][] } {
  const R = r, px = Math.min(2048, Math.ceil(2 * R)), k = px / (2 * R), cv = document.createElement('canvas'); cv.width = cv.height = px;
  const g = cv.getContext('2d')!;
  if (alt > 0.5) {
    g.save(); g.beginPath(); g.arc(px / 2, px / 2, R * k, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#1b1b1b';
    // har koʻpburchak alohida — yoʻnalishi har xil boʻlsa ham ustma-ust tushganda teshik qolmaydi
    for (const pr of prisms) for (const poly of shadowOf(pr, alt, az)) { g.beginPath(); poly.forEach((p, i) => { const x = px / 2 + p[0] * k, y = px / 2 - p[1] * k; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.fill(); }
    g.restore();
  }
  const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132;
  return { url: cv.toDataURL(), coords: [[S.c[0] - R / kx, S.c[1] + R / ky], [S.c[0] + R / kx, S.c[1] + R / ky], [S.c[0] + R / kx, S.c[1] - R / ky], [S.c[0] - R / kx, S.c[1] - R / ky]] };
}
/** Gipsometrik rang: past → yuqori (doira ichida) */
function gipsImage(g: TerrainGrid, r: number, pal: string[]): { url: string; coords: [number, number][] } {
  const n = g.n, cv = document.createElement('canvas'); cv.width = cv.height = n;
  const cx = cv.getContext('2d')!, img = cx.createImageData(n, n), lo = g.min, span = Math.max(1, g.max - g.min);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -g.radius + i * g.step, y = -g.radius + j * g.step, o = ((n - 1 - j) * n + i) * 4, v = g.h[j * n + i];
    if (x * x + y * y > r * r || !Number.isFinite(v)) continue;
    const c = rampColor(pal, (v - lo) / span);
    img.data[o] = parseInt(c.slice(1, 3), 16); img.data[o + 1] = parseInt(c.slice(3, 5), 16); img.data[o + 2] = parseInt(c.slice(5, 7), 16); img.data[o + 3] = 230;
  }
  cx.putImageData(img, 0, 0);
  const kx = 111_320 * Math.cos(g.center[1] * Math.PI / 180), ky = 111_132, R = g.radius + g.step / 2;
  const W = g.center[0] - R / kx, E = g.center[0] + R / kx, N = g.center[1] + R / ky, So = g.center[1] - R / ky;
  return { url: cv.toDataURL(), coords: [[W, N], [E, N], [E, So], [W, So]] };
}
/** Nishab (13.11): 3×3 tekislangan qiyalik + bilinear interpolatsiya — piksellar koʻrinmaydi, doira bilan aniq kesiladi */
/** Global aholi rastri (GHS-POP): har piksel — 90 m katak zichligi (kataklar koʻrinadi), faqat doira ichida */
function popImage(pw: PopWin, px = 384): { url: string; coords: [number, number][] } {
  const clip = S.r, cv = document.createElement('canvas'); cv.width = cv.height = px;
  const cx = cv.getContext('2d')!, img = cx.createImageData(px, px), k = 2 * clip / px;
  const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132;
  for (let r = 0; r < px; r++) for (let q = 0; q < px; q++) {
    const x = -clip + (q + 0.5) * k, y = clip - (r + 0.5) * k, d = Math.hypot(x, y); if (d > clip) continue;
    const c = ghsCol(popDens(pw, S.c[0] + x / kx, S.c[1] + y / ky)); if (!c) continue;
    const p = (r * px + q) * 4, edge = Math.min(1, (clip - d) / k);
    img.data[p] = parseInt(c.slice(1, 3), 16); img.data[p + 1] = parseInt(c.slice(3, 5), 16); img.data[p + 2] = parseInt(c.slice(5, 7), 16); img.data[p + 3] = Math.round(235 * edge);
  }
  cx.putImageData(img, 0, 0);
  return { url: cv.toDataURL(), coords: [[S.c[0] - clip / kx, S.c[1] + clip / ky], [S.c[0] + clip / kx, S.c[1] + clip / ky], [S.c[0] + clip / kx, S.c[1] - clip / ky], [S.c[0] - clip / kx, S.c[1] - clip / ky]] };
}
function slopeImage(g: TerrainGrid, r: number): { url: string; coords: [number, number][] } {
  const sl = slopeGrid(g), n = g.n, b = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let s = 0, w = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue; const wt = di === 0 && dj === 0 ? 4 : di === 0 || dj === 0 ? 2 : 1; s += sl[jj * n + ii] * wt; w += wt; }
    b[j * n + i] = s / w;
  }
  return smoothImage(b, n, g.step, Math.min(r, g.radius), v => Number.isNaN(v) ? null : slopeColor(v), v => v <= 2 ? 70 : v <= 3 ? 70 + (v - 2) * 145 : 215, 512, ctrOff(g.center));
}
function roseSvg(p: number[]): string {
  const mx = Math.max(...p, 1e-6), R = 78, c = 90;
  const petals = p.map((v, i) => {
    const a0 = ((i * 22.5 - 9) - 90) * Math.PI / 180, a1 = ((i * 22.5 + 9) - 90) * Math.PI / 180, r0 = 15, r = r0 + 4 + (v / mx) * (R - r0 - 4);
    const P = (rr: number, a: number) => `${(c + rr * Math.cos(a)).toFixed(1)} ${(c + rr * Math.sin(a)).toFixed(1)}`;
    return `<path d="M${P(r0, a0)}L${P(r, a0)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${P(r, a1)}L${P(r0, a1)}A${r0} ${r0} 0 0 0 ${P(r0, a0)}Z"/>`;
  }).join('');
  return `<svg viewBox="0 0 180 180" width="180" height="180"><circle cx="90" cy="90" r="${R}" fill="none" stroke="#3f8f6b" stroke-opacity=".45" stroke-dasharray="2 3"/><g fill="#3f8f6b" fill-opacity=".72" stroke="#ffffff" stroke-width="1">${petals}</g><text x="90" y="9" text-anchor="middle" font-size="10" font-weight="700" fill="#3f8f6b">N</text></svg>`;
}

/* ---------------- ishga tushirish ---------------- */
/* ================= Aksonometriya («Joy-B» + «Joy-D») ================= */
type Mode = 'map' | 'axo';
let mode: Mode = location.hash.startsWith('#/axo') ? 'axo' : 'map';
type AxoMod = typeof import('./axo');
let AX: AxoMod | null = null;
let axo: InstanceType<AxoMod['Axo']> | null = null;
let axBundle: { key: string; b: ContextBundle } | null = null, axMsg = '', axSat = false, axBusy = false;
/** 3D uslub: Master rejadagi uslublar bilan bir xil (kalit umumiy — «mr-style») yoki xarita palitrasi */
type AxSt = 'albom' | 'rangli' | 'arctic' | 'funksiya' | 'minimal' | 'tungi' | 'palitra';
const AX_STYLES: [AxSt, string, string][] = [['albom', 'Qogʻoz', 'oq binolar, soyalar'], ['rangli', 'Shahar ranglari', 'OSM ranglari, sunʼiy yoʻldosh'], ['arctic', 'Gips maket', 'oq gil model'], ['funksiya', 'Funksional', 'funksiya ranglari'], ['minimal', 'Chizma', 'oq-qora grafika'], ['tungi', 'Tungi', 'qorongʻi fon, yorqin tahlil'], ['palitra', 'Xarita palitrasi', '7 ta uslubdan']];
let axStyle: AxSt = (() => { try { const v = localStorage.getItem('joy-axstyle') ?? localStorage.getItem('mr-style'); return AX_STYLES.some(x => x[0] === v) ? v as AxSt : 'albom'; } catch { return 'albom'; } })();
const AXST = (() => { try { return JSON.parse(localStorage.getItem(scoped('joy-axo')) || 'null') as { view?: string; order?: string[]; vis?: Record<string, boolean>; ex?: boolean; gap?: number; day?: number; hour?: number; anim?: boolean; sun?: string; col?: Record<string, string>; lbl?: string; far?: boolean; wl?: string; wa?: boolean; wf?: string; wh?: boolean; bw?: Record<string, number> } | null; } catch { return null; } })() ?? {};
/** E4a: foydalanuvchi ranglari (asosiy obyekt, tahlil 1, tahlil 2, atrof) — boʻsh boʻlsa uslub rangi */
type AxColKey = 'main' | 'a1' | 'a2' | 'atrof';
const AX_COLS: [AxColKey, string, string][] = [['main', 'Asosiy obyekt', 'uchastka va markaz'], ['a1', 'Tahlil 1', 'quyosh, shamol'], ['a2', 'Tahlil 2', 'radius halqasi'], ['atrof', 'Atrof binolari', 'kontekst']];
const AX_SW = ['#d2492f', '#e0532c', '#c0643a', '#e8a317', '#f2c94c', '#3f8f6b', '#2f8a5f', '#3a7bd5', '#24507e', '#7b74d6', '#141518', '#5c5a55', '#9a978f', '#c9c2b5', '#dedad2', '#f1efea', '#ffffff', '#2a2e34'];
const axCol: Partial<Record<AxColKey, string>> = (() => { const o: Partial<Record<AxColKey, string>> = {}; const c = AXST.col ?? {}; for (const [k] of AX_COLS) { const v = c[k]; if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) o[k] = v.toLowerCase(); } return o; })();
let axColOpen = false;
function axSave(): void { if (!axo) return; try { localStorage.setItem(scoped('joy-axo'), JSON.stringify({ view: axo.view, order: axo.order, vis: axo.vis, ex: axo.exploded, gap: axo.gap, day: axo.day, hour: axo.hour, anim: axo.animate, sun: axo.sunStyle, city: axo.cityLook, site: axo.siteLook, col: axCol, lbl: axo.labelMode, far: axo.farOn, wl: axo.windLook, wa: axo.windAll, wf: axo.windField, wh: axo.windH, bw: axo.bahoW })); } catch { /* */ } }
function renderMode(): void {
  modeSw.replaceChildren(h('div', { class: 'seg', role: 'group', 'aria-label': tr('Koʻrinish') },
    ...([['map', 'Xarita', 'Xarita'], ['axo', 'Aksonometriya', 'Akson.']] as const).map(([k, n, s]) => h('button', { type: 'button', 'data-mode': k, 'aria-pressed': mode === k, title: tr(n), onclick: () => setMode(k) }, h('span', { class: 'l' }, tr(n)), h('span', { class: 's', 'aria-hidden': 'true' }, tr(s))))));
  root.classList.toggle('mode-axo', mode === 'axo'); axoEl.hidden = mode !== 'axo';
}
function setMode(m: Mode): void {
  mode = m; history.replaceState(null, '', m === 'axo' ? '#/axo' : location.pathname + location.search);
  renderMode();
  if (m === 'axo') void enterAxo(); else { map?.resize(); }
}
async function enterAxo(): Promise<void> {
  renderAxo();
  if (!AX) { axMsg = tr('3D sahna yuklanmoqda…'); renderAxo(); AX = await import('./axo'); }
  if (!axo) {
    axo = new AX.Axo(axoEl);
    if (AXST.view === 'plan' || AXST.view === 'axo' || AXST.view === 'persp') axo.view = AXST.view;
    if (Array.isArray(AXST.order) && !AXST.order.includes('transport')) { const i = AXST.order.indexOf('kochalar'); AXST.order.splice(i + 1, 0, 'transport'); }   // 26.10: yangi qatlam
    if (Array.isArray(AXST.order) && !AXST.order.includes('baho')) AXST.order.push('baho');   // 17.12: yangi qatlam — eng yuqorida
    if (Array.isArray(AXST.order) && AXST.order.length === AX.AX_LAYERS.length) axo.order = AXST.order as typeof axo.order;
    if (AXST.sun === 'yelpigich') axo.sunStyle = 'yelpigich';
    if (typeof AXST.far === 'boolean') axo.farOn = AXST.far;
    if (AXST.wl === 'oqim' || AXST.wl === 'strelka' || (AXST.wl === 'zich' && axo.gpuOk)) axo.windLook = AXST.wl;
    if (typeof AXST.wa === 'boolean') axo.windAll = AXST.wa;
    if (AXST.wf === 'none' || AXST.wf === 'oqim' || AXST.wf === 'yillik') axo.windField = AXST.wf;
    if (typeof AXST.wh === 'boolean') axo.windH = AXST.wh;
    if (AXST.bw) for (const k of Object.keys(axo.bahoW) as (keyof typeof axo.bahoW)[]) if (typeof AXST.bw[k] === 'number') axo.bahoW[k] = AXST.bw[k];
    { const A = AXST as { city?: string; site?: string }; if (A.city && ['odatiy', 'oq', 'shisha', 'kontur'].includes(A.city)) axo.cityLook = A.city as typeof axo.cityLook; if (A.site && ['punktir', 'tola', 'devor', 'shtrix'].includes(A.site)) axo.siteLook = A.site as typeof axo.siteLook; }
    if (AXST.lbl === 'nom' || AXST.lbl === 'raqam') axo.labelMode = AXST.lbl;
    if (AXST.vis) Object.assign(axo.vis, AXST.vis);
    axo.exploded = !!AXST.ex; if (AXST.gap) axo.gap = AXST.gap; if (AXST.day != null) axo.day = AXST.day; if (AXST.hour != null) axo.hour = AXST.hour; if (AXST.anim === false) axo.animate = false;
    axo.onChange = () => { renderNotes(); axSyncTime(); };
    void takeInbox().then(() => restoreModel());
    (window as unknown as { joyAxo: unknown }).joyAxo = axo;
  }
  // maʼlumot: kontekst (binolar, yoʻllar, relyef) + xizmatlar, raqobatchilar, shamol
  if (D.poi.st === 'idle') run('poi', () => ctx.loadJoyPoi(S.c, S.r));
  if (D.comp.st === 'idle') ensureComp();
  if (D.wind.st === 'idle') ensureWind();
  await needCtx();
  axBuild(); renderAxo();
}
let axT0: ReturnType<typeof setTimeout> | undefined;
function axBuild(): void {
  clearTimeout(axT0);
  axT0 = setTimeout(() => {
    if (!axo || !axBundle || mode !== 'axo') return;
    const pins: { at: LngLat; label: string; col: string }[] = [];
    for (const p of D.poi.v?.pois ?? []) if (SVC_KINDS.includes(p.kind) && distM(S.c, p.at) <= S.r) pins.push({ at: p.at, label: p.name || tr(SVC_SHORT[p.kind]), col: SVC_COL[p.kind] });
    const cat = CATS.find(c => c.id === S.cat) ?? CATS[0];
    for (const c of D.comp.v ?? []) if (c.d <= S.r) pins.push({ at: c.at, label: c.name || tr(cat.name), col: '#7a5a3c' });
    const w = windV(), pw = POP.st === 'ok' && POP.key === popKey() ? POP.v : undefined, pop: { at: LngLat; v: number }[] = [];
    if (axo.vis.aholi && !pw) loadPop();
    if (pw) for (let j = 0; j < pw.h; j++) for (let i = 0; i < pw.w; i++) { const v = pw.v[j * pw.w + i]; if (v > 0) pop.push({ at: [pw.lon0 + (i + 0.5) * pw.dx, pw.lat0 - (j + 0.5) * pw.dy], v }); }
    axo.setData({ pop, popCell: pw ? pw.dy * 111_132 : 50, bundle: axBundle.b, center: S.c, r: S.r, pins, svc: (D.poi.v?.pois ?? []).filter(p => SVC_KINDS.includes(p.kind) && distM(S.c, p.at) <= S.r + 500).map(p => p.at), wind: w ? { petals: w.w.petals, rose: w.w.rose, bins: w.bins, mean: w.w.mean } : null, sat: axSat, dark: isDark() || axStyle === 'tungi', pal: PALETTES[palKey()], site: S.site ?? null, style: axStyle, cols: { ...axCol } });
    axFarSync();
    renderNotes();
  }, 150);
}
/** 03.12: doiradan tashqari atrof binolari (uzoq kontekst, context/load · fetchFar) — yoqilgan boʻlsa bir marta yuklanadi (kesh: ContextManager) */
let axFar: { key: string; list: { rings: LngLat[][]; h: number }[] | null } | null = null;
function axFarSync(): void {
  if (!axo || !axBundle || !axo.farOn) return;
  const b = axBundle.b, key = `${b.center.join()}|${b.radius}`;
  if (axFar?.key === key) { axo.setFar(axFar.list); return; }
  const mine: NonNullable<typeof axFar> = { key, list: null }; axFar = mine; axo.setFar(null);
  void ctx.loadFar(b.center, b.radius).then(f => { if (axFar !== mine) return; mine.list = f?.buildings ?? null; if (axo && axBundle?.b === b) axo.setFar(mine.list); });
}
function ensureComp(): void { const keep = S.on; if (!isOn('raqobat')) S.on = [...S.on, 'raqobat']; ensure(); S.on = keep; }
function ensureWind(): void { const keep = S.on; if (!isOn('shamol')) S.on = [...S.on, 'shamol']; ensure(); S.on = keep; }
const axMsgEl = h('div', { class: 'joy-axmsg' });
function renderAxoMsg(): void { axMsgEl.textContent = axMsg; axMsgEl.hidden = !axMsg; if (!axMsgEl.isConnected) axoEl.append(axMsgEl); }
/** «Ranglar» bloki (E4a): sukut boʻyicha yopiq; har guruh uchun namuna ranglar, «Uslub» — uslub rangiga qaytish */
function axColsBlock(): HTMLElement {
  const n = Object.keys(axCol).length;
  const set = (k: AxColKey, v: string | null) => { if (v) axCol[k] = v; else delete axCol[k]; axSave(); axBuild(); renderAxo(); };
  return h('div', { class: 'joy-axcols', id: 'axCols' },
    h('button', { type: 'button', class: 'hd', 'aria-expanded': axColOpen, onclick: () => { axColOpen = !axColOpen; renderAxo(); } },
      h('span', {}, tr('Ranglar')), n ? h('span', { class: 'chip' }, tf('${n} ta oʻzgartirilgan', { n })) : h('span', { class: 't-small' }, tr('uslub ranglari')), ic(ICON.chev)),
    ...(axColOpen ? [
      ...AX_COLS.map(([k, nm, sub]) => h('div', { class: 'grp', 'data-col': k },
        h('div', { class: 'gl' }, h('i', { class: 'cur', style: axCol[k] ? `background:${axCol[k]}` : '' }), h('b', {}, tr(nm)), h('span', { class: 't-small' }, tr(sub))),
        h('div', { class: 'joy-sws', role: 'group', 'aria-label': tr(nm) },
          h('button', { type: 'button', class: 'joy-sw auto', 'data-sw': '', 'aria-pressed': !axCol[k], title: tr('Uslub rangi'), 'aria-label': tr('Uslub rangi'), onclick: () => set(k, null) }, 'A'),
          ...AX_SW.map(c => h('button', { type: 'button', class: 'joy-sw', 'data-sw': c, 'aria-pressed': axCol[k] === c, 'aria-label': c, title: c, style: `background:${c}`, onclick: () => set(k, c) }))))),
      h('button', { type: 'button', class: 'btn btn-sm btn-ghost', id: 'axColReset', disabled: !n, onclick: () => { for (const [k] of AX_COLS) delete axCol[k]; axSave(); axBuild(); renderAxo(); } }, tr('Uslub ranglariga qaytarish')),
    ] : []));
}
function renderAxo(): void {
  renderAxoMsg();
  const A = AX, a = axo;
  if (!A || !a) { axL.replaceChildren(h('div', { class: 't-small' }, kutYoz(tr('Yuklanmoqda…')))); axT.replaceChildren(); renderNotes(); return; }
  const re = () => { a.applyLayers(); axSave(); renderAxo(); };
  axL.replaceChildren(
    h('div', { class: 't-small' }, tr('Joyshunos · diagramma')),
    h('div', { class: 'ttl' }, D.addr.v ?? `${S.c[1].toFixed(4)}, ${S.c[0].toFixed(4)}`),
    h('div', { class: 'seg vw', role: 'group', 'aria-label': tr('Koʻrinish') }, ...([['plan', 'Reja'], ['axo', 'Aksonometriya'], ['persp', '3D']] as const).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': a.view === k, onclick: () => { a.setView(k); axSave(); renderAxo(); } }, tr(n)))),
    h('div', { class: 'seg', role: 'group', 'aria-label': tr('Qatlamlar') }, ...([[false, 'Yigʻilgan'], [true, 'Yoyilgan']] as const).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': a.exploded === k, onclick: () => { a.setExplode(k); axSave(); renderAxo(); } }, tr(n)))),
    h('div', { class: 'row' }, h('span', { class: 't-small' }, tr('Oraliq')), h('div', { class: 'stepper' },
      h('button', { type: 'button', 'aria-label': tr('Kamaytirish'), onclick: () => { a.setExplode(a.exploded, Math.max(60, a.gap - 40)); axSave(); renderAxo(); } }, '−'), h('span', {}, String(a.gap)),
      h('button', { type: 'button', 'aria-label': tr('Oshirish'), onclick: () => { a.setExplode(a.exploded, Math.min(600, a.gap + 40)); axSave(); renderAxo(); } }, '+'))),
    h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Fon') }, ...([[false, 'Maket'], [true, 'Sunʼiy yoʻldosh']] as const).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': axSat === k, onclick: () => { axSat = k; axBuild(); renderAxo(); } }, tr(n)))),
    h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Quyosh yoʻli'), id: 'axSun' }, ...([['gumbaz', 'Quyosh gumbazi'], ['yelpigich', 'Yelpigʻich']] as const).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': a.sunStyle === k, onclick: () => { a.sunStyle = k; axSave(); axBuild(); renderAxo(); } }, tr(n)))),
    h('div', { class: 't-small' }, tr('Shahar fonda')),
    h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Shahar fonda'), id: 'axCity' }, ...([['oq', 'Oq'], ['shisha', 'Shisha'], ['kontur', 'Kontur'], ['odatiy', 'Odatiy']] as const).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': a.cityLook === k, onclick: () => { a.cityLook = k; axSave(); axBuild(); renderAxo(); } }, tr(n)))),
    // 03.12 (egasi): doiradan tashqari atrof — och rangda koʻrinib tursin (kesilgan disk oʻrniga)
    h('div', { class: 't-small' }, tr('Doiradan tashqari atrof')),
    h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Doiradan tashqari atrof'), id: 'axFar' }, ...([[false, 'Yashirin'], [true, 'Och rangda']] as const).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': a.farOn === k, onclick: () => { a.setFarOn(k); axSave(); axFarSync(); renderAxo(); } }, tr(n)))),
    h('div', { class: 't-small' }, tr('Uchastka')),
    h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Uchastka'), id: 'axSite' }, ...([['tola', 'Yashil'], ['devor', 'Devor'], ['shtrix', 'Shtrix'], ['punktir', 'Punktir']] as const).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': a.siteLook === k, onclick: () => { a.siteLook = k; axSave(); axBuild(); renderAxo(); } }, tr(n)))),
    h('div', { class: 't-small' }, tr('Obyekt yorliqlari')),
    h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Obyekt yorliqlari'), id: 'axLbl' }, ...([['raqam', 'Raqam va roʻyxat'], ['nom', 'Nom xaritada']] as const).map(([k, n]) => h('button', { type: 'button', 'data-lbl': k, 'aria-pressed': a.labelMode === k, onclick: () => { a.labelMode = k; axSave(); axBuild(); renderAxo(); } }, tr(n)))),
    h('div', { class: 'glabel' }, tr('Loyiha')),
    h('div', { class: 'row wrap' },
      h('button', { type: 'button', class: 'btn btn-sm', id: 'axModel', title: tr('OBJ yoki GLB (metr, Y — yuqoriga); markaz — tanlangan nuqta'), onclick: () => pickModel() }, tr('Model yuklash')),
      a.hasModel() ? h('button', { type: 'button', class: 'btn btn-sm btn-ghost', title: tr('Modelni 15° burish'), onclick: () => { a.modelRot = (a.modelRot + 15) % 360; a.placeModel(); } }, '↻ 15°') : null,
      a.hasModel() ? h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: () => { a.setModel(null); void cacheDel(scoped('joy-model')); renderAxo(); } }, tr('Olib tashlash')) : null),
    S.site ? h('div', { class: 't-small' }, tf('Uchastka: ${a} ga — har qatlamda ajratib koʻrsatiladi', { a: fmt(ringArea(S.site) / 10000, 2) }))
      : h('div', { class: 'note', id: 'axNoSite' }, h('b', {}, tr('Uchastka chizilmagan')), h('br'), tr('Shuning uchun aksonometriyada uchastka koʻrinmaydi — faqat tahlil nuqtasi.'),
        h('div', { class: 'row', style: 'margin-top:8px;gap:6px;flex-wrap:wrap' },
          h('button', { type: 'button', class: 'btn btn-sm', id: 'axSiteDraw', onclick: () => { setMode('map'); startDraw('site'); } }, tr('Xaritada chizish')),
          kpsSite() ? h('button', { type: 'button', class: 'btn btn-sm', id: 'axSiteK', title: tr('Joyshunos va Master rejaning «Joy va uchastka» qadamida belgilangan hudud'), onclick: () => { const r = kpsSite(); if (r) { setSite(r, false); axBuild(); renderAxo(); } } }, tr('1-qadamdan')) : null)),
    h('div', { class: 't-small' }, tr('Ushlab suring: quyosh — vaqtni oʻzgartiradi, shamol strelkasi — yoʻnalishni buradi, belgi — joyini koʻchiradi.')),
    h('div', { class: 't-small' }, tr('Shamol koʻrinishi')),
    h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Shamol koʻrinishi'), id: 'axWindLook' }, ...([['oqim', 'Jonli oqim'], ...(a.gpuOk ? [['zich', 'Zich oqim']] : []), ['strelka', 'Strelkalar']] as ['oqim' | 'zich' | 'strelka', string][]).map(([k, n]) => h('button', { type: 'button', 'data-wl': k, 'aria-pressed': a.windLook === k, title: k === 'zich' ? tr('Videokartada hisoblanadigan zich oqim') : undefined, onclick: () => { a.setWindLook(k); axSave(); renderAxo(); } }, tr(n)))),
    // 16.12 zich oqim: yerdagi tezlik maydoni va bino balandligi boʻyicha pana
    ...(a.windLook === 'zich' && a.gpuOk ? [
      h('div', { class: 't-small' }, tr('Shamol maydoni')),
      h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Shamol maydoni'), id: 'axWindField' }, ...([['none', 'Yoʻq'], ['oqim', 'Oqim tezligi'], ['yillik', 'Yillik']] as const).map(([k, n]) => h('button', { type: 'button', 'data-v': k, 'aria-pressed': a.windField === k, onclick: () => { a.setWindField(k); axSave(); renderAxo(); } }, tr(n)))),
      h('div', { class: 't-small' }, tr('Bino balandligi')),
      h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Bino balandligi'), id: 'axWindH', title: tr('Bino orqasidagi pana ≈ 2,5 × balandlik (taxminiy qoida, CFD emas)') }, ...([[false, 'Hisobga olinmaydi'], [true, 'Hisobga olinadi']] as const).map(([k, n]) => h('button', { type: 'button', 'data-v': String(k), 'aria-pressed': a.windH === k, onclick: () => { a.setWindH(k); axSave(); renderAxo(); } }, tr(n))))] : []),
    h('div', { class: 'row wrap' },
      h('button', { type: 'button', class: 'btn btn-sm btn-ghost', disabled: !a.flowDeg.some(v => v != null), onclick: () => a.resetWind() }, tr('Shamolni tiklash')),
      h('button', { type: 'button', class: 'btn btn-sm btn-ghost', disabled: !a.pinMoves.size, onclick: () => { a.resetPins(); renderAxo(); } }, tr('Belgilarni tiklash'))),
    h('div', { class: 'glabel' }, tr('Uslub')),
    h('div', { class: 'joy-sty', role: 'group', 'aria-label': tr('Uslub') }, ...AX_STYLES.map(([k, n, sub]) => h('button', { type: 'button', 'data-sty': k, 'aria-pressed': axStyle === k, onclick: () => { axStyle = k; try { localStorage.setItem('joy-axstyle', k); } catch { /* */ } axBuild(); renderAxo(); } }, h('b', {}, tr(n)), h('span', {}, tr(sub))))),
    ...(axStyle === 'palitra' ? [(() => { const m = palMenu(() => { axBuild(); renderAxo(); renderBase(); }); m.classList.add('inline'); return m; })()] : []),
    axColsBlock(),
    h('div', { class: 'glabel' }, tr('Qatlamlar · pastdan yuqoriga')),
    h('ol', { class: 'joy-axlist' }, ...a.order.map((id, i) => {
      const L = A.AX_LAYERS.find(l => l.id === id)!;
      return h('li', { 'data-ax': id, class: a.vis[id] ? '' : 'off' },
        h('button', { type: 'button', class: `check${a.vis[id] ? ' on' : ''}`, role: 'checkbox', 'aria-checked': a.vis[id], 'aria-label': tr(L.name), onclick: () => { a.vis[id] = !a.vis[id]; if (id === 'aholi' && a.vis[id]) axBuild(); re(); } }, svgIcon('<path d="M5 12l5 5 9-10"/>')),
        h('span', { class: 'n' }, String(i + 1).padStart(2, '0')), h('i', { style: `background:${L.color}` }), h('span', { class: 'nm' }, tr(L.name), a.exploded && (id === 'shamol' || id === 'quyosh') ? h('small', {}, tr('yigʻilganda koʻrinadi')) : null),
        h('button', { type: 'button', class: 'mv', title: tr('Pastga'), 'aria-label': tr('Pastga'), disabled: i === 0, onclick: () => { [a.order[i - 1], a.order[i]] = [a.order[i], a.order[i - 1]]; re(); } }, '↓'),
        h('button', { type: 'button', class: 'mv', title: tr('Yuqoriga'), 'aria-label': tr('Yuqoriga'), disabled: i === a.order.length - 1, onclick: () => { [a.order[i + 1], a.order[i]] = [a.order[i], a.order[i + 1]]; re(); } }, '↑'));
    })),
    h('p', { class: 't-small' }, tr('Yoyilgan rejimda qatlamlar bir-biridan koʻtariladi; tartibini oʻqlar bilan almashtiring. Sichqoncha: chap — aylantirish, oʻng — surish, gʻildirak — masshtab.')),
    // 17.12 joy bahosi: mezonlar ogʻirligi (yoqilganda)
    ...(a.vis.baho ? [
      h('div', { class: 'glabel' }, tr('Joy bahosi · mezonlar ogʻirligi')),
      ...([['xizmat', 'Xizmatlarga yaqinlik'], ['yashil', 'Yashil va suvga yaqinlik'], ['kocha', 'Koʻchaga chiqish'], ['nishab', 'Tekis joy']] as const).map(([k, n]) => h('div', { class: 'joy-bw' },
        h('span', { class: 't-small' }, tr(n)),
        h('div', { class: 'seg sm', role: 'group', 'aria-label': tr(n), 'data-bw': k }, ...([[0, 'Yoʻq'], [1, 'Oddiy'], [2, 'Muhim']] as const).map(([v, t]) => h('button', { type: 'button', 'aria-pressed': a.bahoW[k] === v, onclick: () => { a.setBahoW(k, v); axSave(); renderAxo(); } }, tr(t)))))),
      h('p', { class: 't-small' }, tr('Xizmatlar — 500 m ichida, yashil va suv — 400 m gacha, transport koʻchasi — 200 m gacha, nishab — 15 % gacha. Bino va suv ichi baholanmaydi. Taxminiy koʻrsatkich, meʼyor emas.'))] : []),
  );
  // vaqt qatori
  const hr = a.hour, pct = (hr - 5) / 15 * 100;
  const rng = h('div', { class: 'range', role: 'slider', tabindex: 0, 'aria-label': tr('Soat'), 'aria-valuemin': 5, 'aria-valuemax': 20, 'aria-valuenow': hr }, h('b'), h('em', { style: `width:${pct}%` }), h('i', { style: `left:${pct}%` }));
  const setH = (v: number) => { a.setTime(a.day, Math.round(Math.min(20, Math.max(5, v)) * 4) / 4); axSave(); renderAxoTime(); };
  rng.addEventListener('pointerdown', e => {
    const box = rng.getBoundingClientRect(), mv = (ev: PointerEvent) => setH(5 + (ev.clientX - box.left) / box.width * 15);
    mv(e as PointerEvent); rng.setPointerCapture((e as PointerEvent).pointerId);
    const up = () => { rng.removeEventListener('pointermove', mv as EventListener); rng.removeEventListener('pointerup', up); };
    rng.addEventListener('pointermove', mv as EventListener); rng.addEventListener('pointerup', up);
  });
  rng.addEventListener('keydown', e => { if (e.key === 'ArrowRight') setH(a.hour + 0.25); if (e.key === 'ArrowLeft') setH(a.hour - 0.25); });
  const hh = (v: number) => `${Math.floor(v)}:${String(Math.round((v % 1) * 60)).padStart(2, '0')}`;
  axT.replaceChildren(
    h('span', { class: 't-small' }, tr('Vaqt')),
    h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Kun') }, ...A.SUN_DAYS.map(([, , n], k) => h('button', { type: 'button', 'aria-pressed': a.day === k, onclick: () => { a.setTime(k, a.hour); axSave(); renderAxo(); } }, tr(n)))),
    rng, h('b', { class: 'tm', id: 'axTm' }, hh(hr)),
    h('span', { class: 'vr' }),
    h('button', { type: 'button', class: 'btn btn-sm btn-ghost', id: 'axAnim', 'aria-pressed': a.animate, title: tr('Shamol strelkalari harakati'), onclick: () => { a.animate = !a.animate; axSave(); renderAxo(); } }, a.animate ? tr('❚❚ Shamol') : tr('▶ Shamol')),
    h('button', { type: 'button', class: 'btn btn-sm btn-ghost icon-btn', title: tr('Yaqinlashtirish'), 'aria-label': tr('Yaqinlashtirish'), onclick: () => a.zoomBy(1.25) }, '+'),
    h('button', { type: 'button', class: 'btn btn-sm btn-ghost icon-btn', title: tr('Uzoqlashtirish'), 'aria-label': tr('Uzoqlashtirish'), onclick: () => a.zoomBy(0.8) }, '−'),
    h('button', { type: 'button', class: 'btn btn-sm btn-ghost', title: tr('Koʻrinishni tiklash'), onclick: () => a.reset() }, tr('Markaz')),
    (() => { const w = h('div', { class: 'joy-exw' }, h('button', { type: 'button', class: 'btn btn-sm', id: 'axExp', 'aria-expanded': expOpen, onclick: () => { expOpen = !expOpen; renderAxo(); } }, tr('Eksport'), ic(ICON.chev)));
      if (expOpen) w.append(h('div', { class: 'joy-menu up', role: 'menu' },
        (() => { const c = coinLabel(tr('SVG · Illustrator (qatlamlar)'), 'joy.axo'); return h('button', { type: 'button', role: 'menuitem', id: 'exSvgL', title: c.title, onclick: () => doExport('svgL') }, c.text); })(),
        (() => { const c = coinLabel(tr('SVG · oddiy'), 'joy.axo'); return h('button', { type: 'button', role: 'menuitem', id: 'exSvg', title: c.title, onclick: () => doExport('svg') }, c.text); })(),
        h('button', { type: 'button', role: 'menuitem', id: 'exGlb', onclick: () => doExport('glb') }, tr('Massing · GLB')),
        h('button', { type: 'button', role: 'menuitem', id: 'exObj', onclick: () => doExport('obj') }, tr('Massing · OBJ')),
        h('button', { type: 'button', role: 'menuitem', id: 'exChz', onclick: () => doExport('chz') }, tr('Chizmadonga yuborish')),
        h('button', { type: 'button', role: 'menuitem', id: 'exSheet', onclick: () => void axoSheets('one') }, tr('Varaq · A3 PDF (joriy koʻrinish)')),
        h('button', { type: 'button', role: 'menuitem', id: 'exSeries', onclick: () => void axoSheets('all') }, tr('Seriya · 5 varaq A3 PDF')),
        h('button', { type: 'button', role: 'menuitem', id: 'exRen', onclick: () => void toRender() }, tr('Render studiyasiga'))));
      return w; })(),
    (() => { const c = coinLabel('PNG · 4K', 'joy.png'); return h('button', { type: 'button', class: 'btn btn-sm btn-primary', id: 'axPng', title: c.title, onclick: () => void exportPng() }, c.text); })(),   // E3: narx tugmada
  );
  axSyncTime = renderAxoTime;
  function renderAxoTime(): void { if (!a) return; const p = (a.hour - 5) / 15 * 100; (rng.querySelector('em') as HTMLElement).style.width = `${p}%`; (rng.querySelector('i') as HTMLElement).style.left = `${p}%`; rng.setAttribute('aria-valuenow', String(a.hour)); const t = document.getElementById('axTm'); if (t) t.textContent = hh(a.hour); }
  renderNotes();
}
/** 16.12 zich oqim: legenda bandi yoniqmi (uchala birga — hammasi) */
function flowOn(a: NonNullable<typeof axo>, i: number): boolean { return a.windLook === 'zich' && a.windAll ? true : i === Math.min(a.flowPick, a.flows.length - 1); }
function renderNotes(): void {
  if (mode !== 'axo') return;
  const a = axo, A = AX, s = a?.sunInfo(), w = windV()?.w, dayName = a && A ? tr(A.SUN_DAYS[a.day][2]) : '—', hrs = a ? a.hour : null;
  const hh = (v: number) => `${Math.floor(v)}:${String(Math.round((v % 1) * 60)).padStart(2, '0')}`;
  const row = (k: string, v: string) => h('div', { class: 'kv' }, h('span', {}, k), h('b', {}, v));
  const it = (c: string, n: string, kind = 'dot') => h('li', {}, h('i', { class: kind, style: `background:${c}` }), tr(n));
  axN.replaceChildren(
    h('div', { class: 'ttl' }, 'Archemistry Lab'),
    row(tr('Joylashuv'), `${S.c[1].toFixed(4)}, ${S.c[0].toFixed(4)}`),
    row(tr('Kun'), dayName),
    row(tr('Vaqt'), hrs != null && a && A ? `${hh(hrs)} (${utcLabel(tzOffsetH(placeOf(S.c[0], S.c[1]).tz, Date.UTC(2026, A.SUN_DAYS[a.day][0] - 1, A.SUN_DAYS[a.day][1], 12)))})` : '—'),
    row(tr('Quyosh'), s ? (s.alt > 0 ? tf('balandlik ${a}°, azimut ${z}°', { a: fmt(s.alt), z: fmt(s.az) }) : tr('ufqdan past')) : '—'),
    row(tr('Shamol'), w ? `${tr(dir8(w.k * 22.5))} · ${fmt(w.share * 100)} %` : '—'),
    row(tr('Radius'), `${S.r} m`),
    h('div', { class: 'glabel' }, tr('Izohlar')),
    h('ul', {}, it(axCol.a1 ?? '#e8a317', 'Quyosh yoʻli (soatlar)'), it('#e0532c', 'Quyosh', 'big'), it(axCol.a1 ?? '#3f8f6b', 'Shamol guli'),
      ...(a?.flows ?? []).map((f, i) => h('li', a!.windLook !== 'strelka' && a!.flows.length > 1 ? { class: 'axflow' + (flowOn(a!, i) ? ' on' : ''), role: 'button', tabindex: 0, 'aria-pressed': flowOn(a!, i), title: tr('Oqimni shu shamol boʻyicha koʻrsatish'), onclick: () => { a!.setFlowPick(i); renderAxo(); }, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); a!.setFlowPick(i); renderAxo(); } } } : {}, h('i', { class: 'bar', style: `background:${f.col}` }), tf('Shamol ${n}: ${d} · ${p} % · ${v} m/s', { n: i + 1, d: tr(dir8(f.deg)), p: fmt(f.share * 100), v: fmt(f.v, 1) }))),
      ...(a && a.windLook === 'zich' && a.windGpuParts && a.flows.length > 1 ? [h('li', { class: 'axflow' + (a.windAll ? ' on' : ''), id: 'axFlowAll', role: 'button', tabindex: 0, 'aria-pressed': a.windAll, onclick: () => { a.setWindAll(true); axSave(); renderAxo(); }, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); a.setWindAll(true); axSave(); renderAxo(); } } },
        h('i', { class: 'bar', style: `background:linear-gradient(90deg,${a.flows.map(f => f.col).join(',')})` }), tr('Uchala shamol birga'))] : []),
      ...(a && a.eff('baho') ? [h('li', { id: 'axBahoLeg' }, h('i', { class: 'bar', style: `background:linear-gradient(90deg,${a.bahoPal.join(',')})` }), tr('Joy bahosi (taxminiy): past → yuqori'))] : []),
      ...(a && a.windLook === 'zich' && a.windGpuParts && a.windField !== 'none' ? [h('li', { id: 'axWindLeg' }, h('i', { class: 'bar', style: `background:linear-gradient(90deg,${a.windLegend.pal[0]},${a.windLegend.pal[1]} 40%,${a.windLegend.pal[2]})` }),
        a.annBusy ? tr('Yillik maydon hisoblanmoqda…') : tf(a.windField === 'yillik' ? 'Yillik oʻrtacha tezlik, 10 m (taxminiy): 0–${m} m/s' : 'Shamol tezligi (taxminiy): 0–${m} m/s', { m: a.windLegend.max }))] : []),
      it('#4c5bd4', 'Xizmatlar'), it('#7a5a3c', 'Raqobatchilar'), it(axCol.a2 ?? '#c0643a', 'Masofa halqalari', 'ring'), it('#6b6965', 'Binolar soyasi', 'sq'), S.site ? it(axCol.main ?? '#d2492f', 'Uchastka', 'ring') : null,
      a?.vis.aholi && a.popList.length ? h('li', {}, h('i', { class: 'bar', style: 'background:linear-gradient(90deg,#fdd0a2,#d94801,#5a1a02)' }), tf('Aholi: katakda eng koʻpi ${n} kishi (${s})', { n: fmt(Math.round(a.popList.reduce((m, p) => Math.max(m, p.v), 0))), s: POP.v?.src === 'kadastr' ? tr('kadastr, 50 m') : 'GHS-POP, 90 m' })) : null),
    ...(a && a.labelMode === 'raqam' && a.pinList.length && a.vis.xizmat ? [h('div', { class: 'glabel' }, tr('Obyektlar')),
      h('ol', { class: 'pl', id: 'axPinList' }, ...a.pinList.map(p => h('li', {}, h('b', { style: `--pc:${p.col}` }, String(p.n)), h('span', { title: p.label }, p.label), h('em', {}, `${fmt(Math.round(p.d / 10) * 10)} m`))))] : []),
    h('p', { class: 't-small' }, tr('Binolar balandligi OSM dan; yozilmaganlari qavat soni yoki maydoniga qarab taxmin qilingan.')),
  );
}
let expOpen = false;
let axSyncTime: () => void = () => {};
function fileName(ext: string): string { return `joyshunos-${S.c[1].toFixed(4)}-${S.c[0].toFixed(4)}.${ext}`; }
/** Joyshunos fayllari: bepul — belgili, toza — tanga bilan (GLB/OBJ — faqat toza) */
function save2(name: string, b0: Blob): void {
  const item = /\.(glb|obj)$/i.test(name) ? 'mr.glb' : /\.svg$/i.test(name) && /joyshunos-/.test(name) ? 'joy.axo' : 'joy.passport';
  void exportGate({ name, item, sample: b0 }).then(mode => { if (!mode) return; if (mode === 'clean') save2raw(name, b0); else void wmFree(name, b0, b0.type).then(x => save2raw(x.name, x.data as Blob)).catch(() => toast(tr('Faylni tayyorlab boʻlmadi — qayta urinib koʻring'))); });   // E1: bepul SVG — belgili PNG
}
function save2raw(name: string, b: Blob): void { const u = URL.createObjectURL(b), x = document.createElement('a'); x.href = u; x.download = name; document.body.append(x); x.click(); x.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
async function doExport(k: 'svgL' | 'svg' | 'glb' | 'obj' | 'chz'): Promise<void> {
  expOpen = false; renderAxo(); if (!axo) return;
  try {
    if (k === 'glb' || k === 'obj') { save2(fileName(k), await axo.massing(k)); return; }
    const { axoSvg } = await import('./axo-svg'), txt = axoSvg(axo, k === 'svgL');
    if (k === 'chz') {
      const { sendToChizmadon } = await import('../kochasoz/io');
      const el = new DOMParser().parseFromString(txt, 'image/svg+xml').documentElement as unknown as SVGSVGElement;
      sendToChizmadon(el, `Joyshunos · ${D.addr.v ?? S.c.join(', ')}`, S.c); return;
    }
    save2(fileName(k === 'svgL' ? 'ai.svg' : 'svg'), new Blob([txt], { type: 'image/svg+xml' }));
  } catch (e) { alert((e as Error).message); }
}
/* ---------------- E4c: aksonometriya tahlil varagʻi (A3) va 5 varaqlik seriya ---------------- */
type AxSheetKind = 'joriy' | 'piyoda' | 'transport' | 'xizmat' | 'quyosh' | 'shamol';
const AX_BASE: import('./axo').AxLayer[] = ['relyef', 'kochalar', 'yashil', 'binolar'];
const AX_SHEETS: [AxSheetKind, string, import('./axo').AxLayer[]][] = [
  ['piyoda', 'Piyoda yetish', AX_BASE], ['transport', 'Transport', [...AX_BASE, 'transport']], ['xizmat', 'Xizmatlar', [...AX_BASE, 'xizmat']],
  ['quyosh', 'Quyosh va soya', [...AX_BASE, 'quyosh']], ['shamol', 'Shamol', [...AX_BASE, 'shamol']],
];
let sheetBusy = false;
/** Joriy kadr (bir xil kamera) → JPEG data URL */
async function axShot(a: import('./axo').Axo): Promise<{ url: string; w: number; h: number }> {
  await new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  const blob = await a.png(2400), bmp = await createImageBitmap(blob), cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
  const g = cv.getContext('2d')!; g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0);
  return { url: cv.toDataURL('image/jpeg', 0.9), w: cv.width, h: cv.height };
}
async function axoSheets(which: 'one' | 'all'): Promise<void> {
  expOpen = false; renderAxo(); const a = axo, A = AX; if (!a || !A || sheetBusy) return;
  sheetBusy = true; toast(tr('Varaq tayyorlanmoqda…'));
  const keep = { vis: { ...a.vis }, day: a.day, hour: a.hour };
  try {
    const R = await import('./report');
    const date = new Date().toISOString().slice(0, 10), addr = D.addr.st === 'ok' ? D.addr.v! : `${S.c[1].toFixed(5)}, ${S.c[0].toFixed(5)}`;
    const kx = 111_320 * Math.cos(S.c[1] * Math.PI / 180), ky = 111_132, loc = (p: LngLat) => ({ x: (p[0] - S.c[0]) * kx, y: (p[1] - S.c[1]) * ky });
    const w = windV(), flows = w ? A.topFlows({ petals: w.w.petals, rose: w.w.rose, bins: w.bins, mean: w.w.mean }) : [];
    const pois = (D.poi.v?.pois ?? []).filter(p => SVC_KINDS.includes(p.kind) && distM(S.c, p.at) <= S.r);
    const comps = (D.comp.v ?? []).filter(c => c.d <= S.r);
    const step = S.r > 600 ? 200 : 100, rings: number[] = []; for (let r = step; r < S.r; r += step) rings.push(r); rings.push(S.r);
    const src = `${tr('© OpenStreetMap hissachilari · AWS Terrain Tiles')}${w ? ` · ${w.src === 'epw' ? 'EPW TMYx' : srcShort(w.src)}: ${srcAttr(w.src)}` : ''}`;
    const kinds = which === 'all' ? AX_SHEETS : [['joriy', 'Joy tahlili', [] as import('./axo').AxLayer[]] as [AxSheetKind, string, import('./axo').AxLayer[]]];
    const pages: { svg: string; widthMm: number; heightMm: number }[] = [];
    for (let i = 0; i < kinds.length; i++) {
      const [k, name, lay] = kinds[i];
      if (k !== 'joriy') { for (const id of A.AX_LAYERS.map(l => l.id)) a.vis[id] = lay.includes(id); a.applyLayers(); }
      if (k === 'quyosh') a.setTime(2, 12);   // 21 dekabr 12:00 — soyalar
      const shot = await axShot(a);
      const on = (id: import('./axo').AxLayer) => a.eff(id);
      const legend: [string, string][] = [];
      if (on('relyef')) legend.push([axCol.a2 ?? '#c0643a', tf('Masofa halqalari · ${r} m ≈ ${m} daq piyoda', { r: S.r, m: walkMin(S.r) })]);
      if (S.site) legend.push([axCol.main ?? '#d2492f', tr('Uchastka')]);
      if (on('transport')) legend.push(['#ff7a2f', tr('Transport oqimi (sxema)')]);
      if (on('aholi') && a.popList.length) legend.push(['#d94801', tf('Aholi zichligi · ustun balandligi — katakdagi kishilar (${s})', { s: POP.v?.src === 'kadastr' ? tr('kadastr, 50 m') : 'GHS-POP, 90 m' })]);
      if (on('xizmat')) { const seen = new Set<string>(); for (const p of pois) if (!seen.has(p.kind)) { seen.add(p.kind); legend.push([SVC_COL[p.kind], tr(SVC_SHORT[p.kind])]); } if (comps.length) legend.push(['#7a5a3c', tr('Raqobatchilar')]); }
      if (on('quyosh')) legend.push([axCol.a1 ?? '#e8a317', tr('Quyosh yoʻli (soatlar)')], ['#6b6965', tf('Binolar soyasi · ${d} ${h}', { d: tr(A.SUN_DAYS[a.day][2]), h: `${String(Math.floor(a.hour)).padStart(2, '0')}:${String(Math.round(a.hour % 1 * 60)).padStart(2, '0')}` })]);
      if (on('shamol')) flows.forEach((f, j) => legend.push([f.col, tf('Shamol ${n}: ${d} · ${p} %', { n: j + 1, d: tr(dir8(f.deg)), p: fmt(f.share * 100) })]));
      let big: { v: string; k: string } | null = null, note: string | null = null;
      if (k === 'piyoda' || k === 'joriy') big = { v: `${walkMin(S.r)} ${tr('daq')}`, k: tf('${r} m radius — piyoda (toʻgʻri chiziqda)', { r: S.r }) };
      if (k === 'transport') big = { v: String(pois.filter(p => p.kind === 'bekat' || p.kind === 'metro').length), k: tf('Jamoat transporti bekatlari · ${r} m ichida', { r: S.r }) };
      if (k === 'xizmat') big = { v: String(pois.length + comps.length), k: tf('Xizmat obyektlari · ${r} m ichida', { r: S.r }) };
      if (k === 'quyosh') { const si = a.sunInfo(); big = si ? { v: `${fmt(si.alt)}°`, k: tr('Quyosh balandligi · 21 dekabr 12:00') } : null; }
      if (k === 'shamol') { if (flows.length) big = { v: tr(dir8(flows[0].deg)), k: tf('Asosiy shamol yoʻnalishi · ${p} % soat', { p: fmt(flows[0].share * 100) }) }; else note = tr('Shamol maʼlumoti yoʻq — strelkalar chizilmadi.'); }
      const objects = on('xizmat') && a.labelMode === 'raqam' ? a.pinList.map(p => ({ n: p.n, name: p.label, d: `${fmt(Math.round(p.d / 10) * 10)} m`, src: 'OSM', col: p.col })) : [];
      const pts = on('xizmat') ? [...pois.map(p => ({ ...loc(p.at), col: SVC_COL[p.kind], n: 0 })), ...comps.map(c => ({ ...loc(c.at), col: '#7a5a3c', n: 0 })), ...(a.labelMode === 'raqam' ? a.pinList.map(p => ({ x: p.x, y: p.y, col: p.col, n: p.n })) : [])] : [];
      pages.push({ widthMm: R.A3[0], heightMm: R.A3[1], svg: R.axoSheet({
        kicker: `${tr('Joyshunos')} · ${tr('Aksonometriya')}`, title: tr(name), sub: `${addr} · ${S.c[1].toFixed(5)}, ${S.c[0].toFixed(5)}`, n: i + 1, of: kinds.length,
        img: shot.url, imgW: shot.w, imgH: shot.h, big, legend, objects, note,
        plan: { r: S.r, rings, site: S.site ? S.site.map(p => { const q = loc(p); return [q.x, q.y] as [number, number]; }) : null, pts, north: tr('Sh') },
        labels: { legend: tr('Shartli belgilar'), objects: tr('Obyektlar'), plan: tr('Mini reja'), src: tr('Manba'), date: tr('Sana') }, src, date,
        stamp: { org: 'Archemistry Lab', service: tr('Joyshunos'), placeL: tr('Hudud'), place: `${addr} · ${S.c[1].toFixed(5)}, ${S.c[0].toFixed(5)}`, authorL: tr('Muallif'), dateL: tr('Sana'), date, sheetL: tr('Varaq'), srcL: tr('Manbalar'), sources: src,
          note: tr('Avtomatik varaq: ochiq maʼlumotlar va modellar; joyida tekshiring.') },
      }) });
      if (k === 'quyosh') a.setTime(keep.day, keep.hour);
    }
    const { svgPdf } = await import('../ui/pdf');
    await svgPdf(pages, `joyshunos-${which === 'all' ? 'seriya' : 'varaq'}-${S.c[1].toFixed(4)}-${S.c[0].toFixed(4)}.pdf`, which === 'all' ? 'joy.passport.all' : 'joy.passport');
  } catch (e) { toast(`${tr('Varaq tayyorlanmadi')}: ${(e as Error).message}`); }
  finally { Object.assign(a.vis, keep.vis); a.applyLayers(); a.setTime(keep.day, keep.hour); sheetBusy = false; renderAxo(); }
}
/** Model: OBJ yoki GLB (fayldan) — IndexedDB da saqlanadi va keyingi ochilishda tiklanadi */
function pickModel(): void {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.obj,.glb,.gltf,model/gltf-binary';
  inp.onchange = async () => { const f = inp.files?.[0]; if (!f) return; const buf = await f.arrayBuffer(); await loadModel(f.name, buf); void cachePut(scoped('joy-model'), { name: f.name, buf: buf.slice(0), center: S.c }).catch(() => {}); };
  inp.click();
}
async function loadModel(name: string, buf: ArrayBuffer, offset: [number, number] = [0, 0], colors = false): Promise<void> {
  if (!axo) return;
  try {
    let obj: import('three').Object3D;
    if (/\.obj$/i.test(name)) { const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js'); obj = new OBJLoader().parse(new TextDecoder().decode(buf)); }
    else { const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'); obj = (await new GLTFLoader().parseAsync(buf, '')).scene; }
    axo.modelOff = offset; axo.setModel(obj, colors); renderAxo();
  } catch (e) {
    // 02.11: alert sahifani toʻxtatib qoʻyardi va saqlangan buzuq model har ochilganda qaytardi — endi xabar va keshdan oʻchirish
    toast(`${tr('Model ochilmadi')}: ${(e as Error).message}`);
    try { await cacheDel(scoped('joy-model')); } catch { /* */ }
  }
}
/** Master rejadan yuborilgan model («joy-inbox»): markaz va model joyi */
async function takeInbox(): Promise<void> {
  try {
    const box = await cacheGet<{ name: string; buf: ArrayBuffer; origin: LngLat; colors?: boolean }>('joy-inbox'); if (!box) return;
    await cacheDel('joy-inbox'); await cachePut(scoped('joy-model'), { name: box.name, buf: box.buf, center: box.origin, colors: !!box.colors });
    if (Math.abs(box.origin[0] - S.c[0]) > 1e-6 || Math.abs(box.origin[1] - S.c[1]) > 1e-6) pick(box.origin);
  } catch { /* */ }
}
async function restoreModel(): Promise<void> {
  try { const m = await cacheGet<{ name: string; buf: ArrayBuffer; center: LngLat; colors?: boolean }>(scoped('joy-model')); if (!m || !axo) return;
    const k = 111_320 * Math.cos(S.c[1] * Math.PI / 180), off: [number, number] = [(m.center[0] - S.c[0]) * k, (m.center[1] - S.c[1]) * 111_132];
    if (Math.hypot(off[0], off[1]) < S.r * 1.5) await loadModel(m.name, m.buf, off, !!m.colors); } catch { /* */ }
}

/** Joriy aksonometriya kadri → Render studiyasi (asos rasm) */
async function toRender(): Promise<void> {
  expOpen = false; renderAxo(); if (!axo) return;
  try {
    const blob = await axo.png(2048), img = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
    const { sendToRender } = await import('../render/inbox');
    await sendToRender({ name: D.addr.v ?? `${S.c[1].toFixed(4)}, ${S.c[0].toFixed(4)}`, from: 'joy', subj: 'joy', img });
  } catch (e) { toast(`Render: ${(e as Error).message}`); }
}
async function exportPng(): Promise<void> {
  if (!axo) return;
  const b = document.getElementById('axPng') as HTMLButtonElement | null; if (b) { b.disabled = true; b.textContent = '…'; }
  try {
    const raw = await axo.png(3840), nm = `joyshunos-${S.c[1].toFixed(4)}-${S.c[0].toFixed(4)}.png`;
    const mode = await exportGate({ name: nm, item: 'joy.png', sample: raw }); if (!mode) { if (b) { b.disabled = false; b.textContent = coinLabel('PNG · 4K', 'joy.png').text; } return; }
    const blob = mode === 'clean' ? raw : await freeRaster(raw), u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = nm; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  } catch (e) { alert((e as Error).message); }
  if (b) { b.disabled = false; b.textContent = coinLabel('PNG · 4K', 'joy.png').text; }
}

function renderAll(): void { root.classList.toggle('an-kocha', isK()); renderHeader(); autoHideTop(header); renderLeft(); renderRight(); renderAsk(); renderBase(); renderMode(); if (mode === 'axo') renderAxo(); document.title = `${tr('Joyshunos')} · Archemistry Lab`; }
renderAll();
onPrices(() => renderAll());   // E3: narx yuklangach tugmalardagi tanga
onLang(() => { renderAll(); paint(); document.documentElement.lang = getLang(); });
onTheme(() => { renderHeader(); restyle(); if (mode === 'axo') axBuild(); });
document.addEventListener('keydown', e => {
  if (isK() && !(e.target as HTMLElement)?.closest?.('input,textarea') && streetKey(e)) { e.preventDefault(); return; }
  if (e.key === 'Escape' && (catOpen || repOpen)) { catOpen = false; repOpen = false; renderRight(); }
  const d = drawing;
  if (d && !(e.target as HTMLElement)?.closest?.('input,textarea')) {
    if (e.key === 'Escape') { drawing = null; measure = ''; if (map) { map.doubleClickZoom.enable(); map.getCanvas().style.cursor = ''; } renderLeft(); paintDraw(); }
    if (e.key === 'Enter') finishDraw();
    if (e.key === 'Backspace') { d.pts.pop(); renderLeft(); paintDraw(); }
  }
});
/** 20.11: Chizmadonga varaq ichi — ildiz <svg> olib tashlanganda undagi shrift (font-family) yoʻqolib, PDF da Times (ʻ ʼ oʻrniga « ¼ ») chiqardi */
function chzInner(svg: string): string {
  const root = /^<svg[^>]*>/.exec(svg)?.[0] ?? '', ff = /font-family="([^"]*)"/.exec(root)?.[1];
  const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  return ff ? `<g font-family="${ff}">${inner}</g>` : inner;
}
/** 3-PR: Master reja loyihasi ichida birinchi ochilganda — tahlil markazi va hududi shu loyihadan */
async function fromProject(): Promise<void> {
  const p = ctxProject(); if (!p || !FRESH) return;
  const d = await (await import('../storage/db')).getProject(p).catch(() => null);
  // 05.12 (sinov 1): yangi alohida Joyshunos loyihasi (Master rejasiz) oldingi joy va qatlamlar (Raqobatchilar · Qahvaxona) bilan ochilardi —
  // endi faqat relyef yoqiq, joy qidiruvga taklif qilinadi
  if (!d) { S.on = ['relyef']; S.act = undefined; save(); paint(); renderRight(); toast(tr('Yangi loyiha: joyni qidiruvda toping yoki xaritada bosing')); (document.getElementById('joyQ') as HTMLInputElement | null)?.focus(); return; }
  if (seedSite(p, d.site?.rings[0])) {
    const r = kpsSite();
    if (r) { const c: LngLat = [r.reduce((a, q) => a + q[0], 0) / r.length, r.reduce((a, q) => a + q[1], 0) / r.length]; pick(c, true); setSite(r, false); return; }
  }
  if (d.origin && Number.isFinite(d.origin[0])) pick([d.origin[0], d.origin[1]], true);
}
void loadProjB();
void initMap().then(() => fromProject()).catch(e => { mapEl.append(h('div', { class: 'joy-maperr note warn' }, tr('Xarita yuklanmadi'), ': ', String((e as Error).message || e))); });
ensure();
if (mode === 'axo') void enterAxo();
/* telefon va planshetda «Toʻliq koʻrinish» ochilgan boʻlsa — qaytish tugmasi */
if (toliqmi() && matchMedia('(pointer:coarse)').matches) document.body.append(h('button', { type: 'button', class: 'btn', id: 'joyQayt', style: 'position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:60;min-height:44px', onclick: () => { toliqTanla(false); location.reload(); } }, tr(Math.min(innerWidth, innerHeight) < 600 ? 'Telefon koʻrinishi' : 'Planshet koʻrinishi')));
