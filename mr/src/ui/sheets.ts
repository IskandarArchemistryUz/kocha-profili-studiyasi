/**
 * Varaqlar oynasi (oldin «Grafika») — maketlar «MR-Varaqlar» (V1 sozlama paneli), «MR-Varaqlar-V2» (varaqlar toʻplami),
 * inventar 4.3. Qobiq — Master reja bilan bir xil: suzuvchi shisha header, chapda varaqlar roʻyxati va 340 px sozlama paneli,
 * oʻrtada haqiqiy oʻlchamdagi oq varaq, pastda koʻrinish asboblari. Varaq va fayl doim oq.
 * Varaqlar loyiha faylida saqlanadi (doc.sheets), uslublar — doc.sheetStyles.
 */
import type { Project, SheetDoc } from '../core/doc';
import { cutSheet } from '../core/streetcutsvg';
import { silSheet, SIL_STYLES } from '../core/siluetsvg';
import { stageSheet } from '../core/stagesheet';
import { costSheet, type CostSheetIn } from '../core/costsheet';
import { feasSheet, type FeasSheetIn } from '../core/feassheet';
import { sensSheet, type SensSheetIn } from '../core/senssheet';
import { swotSheet, type SwotSheetIn } from '../core/swotsheet';
import { tiaSheet, type TiaSheetIn } from '../core/tiasheet';
import { parseTrees, loadRegistry, inRegistry, REG_ATTR, ringDist, TREE_NEAR, TREE_EDGE, factTrees } from '../core/trees';
import { apiBase } from '../account/config';
import { current as acct } from '../account/session';
import { bLevels, hasAntresol, ANTRESOL_SHARE } from '../core/levels';
import { area as areaOf, frame as frameOf } from '../core/geo';
import { uid } from '../core/doc';
import { planApartments } from '../core/apartments';
import { floorGroups, groupName } from '../core/floorplan';
import { aptSheet, sheetGroup } from '../core/aptsheet';
import { shxSheet, type ShxInsolAt } from '../core/shaxmatka';
import { aptPicks, houseTypes } from '../core/albumset';
import { SERVICES } from '../core/services';
import { housePlan, housePlanSvg } from '../core/lowplan';
import { sheetLayout, stageOf, type SheetInner } from '../core/sheet';
import { sheetSvg, sheetChecks, recommendScale, layerOf, bandOn, SHEET_DEFAULT, SHEET_KINDS, SHEET_LAYERS, SCALES, PAPERS, FONTS, type SheetCtx, type SheetSvc, type SheetOpts, type SheetResult, type Paper, type SheetLayerId } from '../core/sheet';
import { LABEL_MODES, type LabelMode } from '../core/labels';
import { h, download, toast, svgIcon, icl, IC, fmt, uiTurn } from './dom';
import { kutYoz } from './kolba';
import { check, dropdown, stepper, sw } from './controls';
import { tr, tf, trSvg, getLang } from '../i18n';
import { stripNormRefs } from '../core/normrefs';
import { logoSvg } from './logo';
import { gstylePicker } from './gstylepick';
import { gstyleById, PARCEL_GREY, PARCEL_GREYS, parcelGrey } from '../core/gstyle';
import { openColor } from './colorpicker';
import { svgPdf } from './pdf';
import { AXO_LAYERS, AXO_LAYER_IDS, AXO_MATS, normAxoEdit, axoEditKey, axoEditCount, copyAxoEdit, hitPick, type AxoEdit, type AxoLayerId, type AxoMatId, type AxoPick } from '../core/axoedit';
import { useDef } from '../core/uses';
import { ksIdle, onKsReady } from '../kochasoz/kssection';
import { catalogItems, docHas, HAS_ALL, offReason, type AlbumHas, type AlbumItem, type FillKind, type FillRes } from '../core/albumpick';
import { openAlbumPick } from './albumpick';
import { isGenplanLayer } from '../context/genplan';
import { isKadastrLayer } from '../context/kadastr';
import './varaqlar.css';

export interface SheetsHost {
  doc: Project;
  ctx: SheetCtx | null;
  /** 02.11: xizmat radiuslari tahlili (9-qadam) — «Xizmat radiusi» varaqlari uchun */
  svc?: () => SheetSvc[];
  /** 02.11: oxirgi insolyatsiya xaritasi (6-qadam) */
  insol?: () => SheetCtx['insol'];
  /** 13.11: derazalar insolyatsiyasi («Kvartiralar» qadami) — bino, qavat (1 dan), modul → uzluksiz soat; hisob yoʻq — null */
  aptInsol?: () => ShxInsolAt | null;
  /** 13.11: derazalar insolyatsiyasini hisoblash (tanga / haftalik sinov editor tomonida) */
  runAptInsol?: () => Promise<ShxInsolAt | null>;
  /** 04.11: shamol guli va oxirgi oqim xaritasi (6-qadam) */
  wind?: () => SheetCtx['wind'];
  /** 01.12: vertikal rejalashtirish natijasi (10-qadam) — «Relyefni tashkil etish rejasi» va «Yer massalari kartogrammasi» */
  grade?: () => SheetCtx['grade'];
  /** 04.12: yiriklashtirilgan smeta («Narx» boʻlimi bilan bitta hisob) — «Yiriklashtirilgan smeta» varagʻi; err — sababi (boshqa meʼyorlar toʻplami, hajm yoʻq) */
  cost?: () => CostSheetIn;
  /** 04.12 (4b): tushum va foyda («Narx» boʻlimidagi «Tushum va foyda» bilan bitta hisob) — «Moliyaviy natija» varagʻi */
  feas?: () => FeasSheetIn;
  /** 04.12 (4d): sezgirlik — «Sezgirlik tahlili» varagʻi */
  sens?: () => SensSheetIn;
  /** 04.12: SWOT — «SWOT tahlili» varagʻi */
  swot?: () => SwotSheetIn;
  /** 08.12: TIA rejimi — «Moliyaviy-iqtisodiy model» varagʻi (6 satr, tushum, natija) */
  tia?: () => TiaSheetIn;
  /** 06.11: yer sathi xaritalari (yuza qizishi, HAND, TWI) — Qatlamlar paneli bilan bir xil hisob */
  gmap?: (k: 'issiq' | 'hand' | 'twi') => SheetCtx['gmap'];
  /** 12.11: daraxtlar inventarizatsiyasini hujjatga yozish (yangi hujjatni qaytaradi) */
  treeInv?: (trees: NonNullable<Project['treeInv']>) => Project;
  /** varaqlar va uslublarni hujjatga yozish */
  save: (sheets: SheetDoc[], styles: NonNullable<Project['sheetStyles']>) => void;
  /** reja va hajmlar DXF (mavjud eksport) */
  dxf: () => void;
  /** joriy varaqni Chizmadonga yuborish (xarita oynasi sifatida, masshtab bilan) */
  toChizmadon?: (svg: string, name: string, scale: number, north?: number) => void;
  /** qaysi varaqdan boshlash (V3 ramkasidan) */
  start?: number;
  /** aksonometriya rasmi (sahnadan, tanlangan uslub va koʻrinish bilan): data URL */
  axo?: (look: NonNullable<SheetOpts['axo']>['look'], view: string | undefined, detail: boolean, ratio: number, labels?: boolean, gstyle?: string, edit?: AxoEdit, ang?: { az: number; tilt: number }) => string;
  /** 17.12: sahnadagi akso burchagi (sahna hozir yoki varaqlarga oʻtishdan oldin akso koʻrinishida boʻlgan; boʻlmasa — null) */
  axoAngle?: () => { az: number; tilt: number } | null;
  /** c77: oxirgi akso rasmidagi binolar (rasmda bosib tanlash) va sahnada maʼlumoti bor qatlamlar */
  axoPicks?: () => AxoPick[];
  axoLayers?: () => AxoLayerId[];
  /** 06.11: akso uslublari 4–6 legendasi (faqat sahnada bor toifalar) */
  axoLegend?: (look: NonNullable<SheetOpts['axo']>['look']) => { color: number; label: string; hatch?: boolean }[];
  /** saqlangan koʻrinishlar (Kamera) */
  views?: { id: string; name: string }[];
  /** 10.12: «Albom tarkibi» oynasi uchun — qaysi tahlil natijasi bor (hisob ishga tushirilmaydi); ijtimoiy bino va cheklov — hujjatdan (docHas) */
  has?: () => Omit<AlbumHas, 'social' | 'limits'>;
  /** 11.12 (albom tekshiruvi 5): «Yuklab toʻldirish» — yetishmayotgan maʼlumotni yuklash yoki hisoblash; keyin yangi atrof (ctxNow) */
  fill?: (k: FillKind) => Promise<FillRes>;
  ctxNow?: () => SheetCtx | null;
  /** 11.12: bosh reja va kadastr qatlamlari — atrof yuklanmagan boʻlsa ham shu varaqlar uchun */
  layersNow?: () => Pick<SheetCtx, 'genplan' | 'kadastr'>;
}

const safe = (s: string) => s.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 60) || 'loyiha';
const KEY = 'mr-sheet';
function lastOpts(): SheetOpts {
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && typeof o === 'object') return norm(o); } catch { /* */ }
  return norm({});
}
/** saqlangan obyektni toʻliq SheetOpts ga keltirish (yangi maydonlar sukut bilan) */
export function norm(o: Record<string, unknown>): SheetOpts {
  const d = structuredClone(SHEET_DEFAULT), x = o as Partial<SheetOpts>;
  const kinds = SHEET_KINDS.map(k => k.id) as string[], papers = ['fit', ...Object.keys(PAPERS)];
  return {
    ...d, ...x,
    kind: kinds.includes(x.kind as string) ? x.kind! : d.kind,
    paper: papers.includes(x.paper as string) ? x.paper! : d.paper,
    scale: typeof x.scale === 'number' && x.scale >= 0 && x.scale <= 100000 ? x.scale : 0,
    landscape: x.landscape !== false,
    title: typeof x.title === 'string' ? x.title : '',
    show: { ...d.show, ...(x.show ?? {}) },
    layers: { ...(x.layers ?? {}) },
    stamp: { ...(x.stamp ?? {}) },
  };
}
/**
 * Sukut toʻplami (02.11, egasi: «albom uchun varaqlarga sukut boʻyicha … varaqlar oʻtmadi»): barcha reja namunalari (bosh reja, funksional,
 * zonalashtirish, figura-fon, landshaft, qavatlar soni, vaziyat sxemasi); har bino turidan 1-qavat va tipik qavat; har past qavatli uy
 * turidan har qavat rejasi (core/albumset).
 */
const SET_V = 10;   // 04.11: shamol, relyef va qurilish navbati; 06.11: yuza qizishi, HAND, TWI varaqlari
function defaultSheets(doc: Project): SheetDoc[] {
  const base = lastOpts(), mk = (o: Partial<SheetOpts>): SheetDoc => ({ id: uid('sh_'), opts: { ...base, mode: 'reja', title: '', stamp: {}, ...o } as unknown as Record<string, unknown> });
  const out: SheetDoc[] = [
    mk({ kind: 'bosh', scale: 0 }),
    mk({ kind: 'bosh', scale: 0, layers: { bld: { fill: 'use' } } as SheetOpts['layers'], stamp: { sheet: 'Funksional reja' } }),
    mk({ kind: 'zona', scale: 0 }), mk({ kind: 'parsel', scale: 0 }),   // 06.11: parsellar rejasi (sukut toʻplamiga; SET_V oshirilmadi — mavjud albomlarga oʻzi qoʻshilmaydi)
    mk({ kind: 'figura', scale: 0 }), mk({ kind: 'landshaft', scale: 0 }), mk({ kind: 'qavat', scale: 0 }),
    mk({ kind: 'vaziyat', scale: 10000 }),
    mk({ kind: 'ijtimoiy', scale: 0 }),   // 12.11: ijtimoiy infratuzilma (eski navbat, 2-band)
    mk({ kind: 'cheklov', scale: 0 }),   // 02.11: tahlil — cheklovlar rejasi va yer balansi
    mk({ kind: 'yashil', scale: 0 }), mk({ kind: 'insol', scale: 0 }),   // 02.11: tahlil — yashil balans, insolyatsiya
    mk({ kind: 'transport', scale: 0 }),
    mk({ kind: 'parkovka', scale: 0 }),   // 12.11: avtoturargohlar sxemasi (eski navbat, 3-band)
    mk({ kind: 'parkstrat', scale: 0 }),   // 12.11: parkovka strategiyasi (3-band davomi)
    mk({ kind: 'yongin', scale: 0 }),   // 12.11: yongʻin marshrutlari (5-band)   // 02.11: tahlil 4 — transport sxemasi
    mk({ kind: 'daraxt', scale: 0 }),   // 12.11: daraxtlar xaritasi (eski navbat, 7-band)
    mk({ kind: 'relyef', scale: 0 }),   // 04.11: tahlil — relyef
    mk({ kind: 'vertikal', scale: 0 }), mk({ kind: 'kartogramma', scale: 0 }),   // 01.12: vertikal rejalashtirish (10-qadam); SET_V oshirilmadi — mavjud albomlarga «Namuna» dan qoʻshiladi
    mk({ kind: 'navbat', scale: 0 }),   // 04.11: tahlil — qurilish navbati
    mk({ kind: 'shamol', scale: 0 }),   // 04.11: tahlil — shamol guli va oqim
    mk({ kind: 'issiq', scale: 0 }), mk({ kind: 'hand', scale: 0 }), mk({ kind: 'twi', scale: 0 }),   // 06.11: tahlil — yer sathi xaritalari
  ];
  for (const sv of ['mtm', 'maktab', 'poliklinika', 'bekat']) out.push(mk({ kind: 'xizmat', svc: sv, scale: 0 }));   // 02.11: tahlil — xizmat radiuslari (editor SVC_ON)
  const PA = planApartments(doc);
  for (const p of aptPicks(PA)) out.push(mk({ mode: 'qavat', plan: { look: 'rang', floor: p.bi + 1, grp: p.gi } }));
  if (PA.length) out.push(mk({ mode: 'shaxmatka', shx: { scope: 'loyiha' } }));   // 13.11: loyiha shaxmatkasi
  houseTypes(doc).forEach((t, i) => { for (let f = 1; f <= t.floors; f++) out.push(mk({ mode: 'uy', plan: { floor: i + 1, grp: f } })); });
  for (const c of doc.cuts ?? []) out.push(mk({ mode: 'kesim', cut: c.id }));
  for (const c of doc.sections ?? []) out.push(mk({ mode: 'siluet', sec: c.id }));
  if (multiStage(doc)) out.push(mk({ mode: 'fazalar' }));
  return out;
}
/** 12.11: har kesim chizigʻiga «Koʻcha profili» varagʻi — yangi kesim qoʻyilsa varaqlarga oʻzi qoʻshiladi (oʻchirilgan kesimniki qoladi: «kesim yoʻq» yozuvi bilan) */
function syncCutSheets(doc: Project, sheets: SheetDoc[]): SheetDoc[] {
  const have = new Set(sheets.map(s => (s.opts as Partial<SheetOpts>).mode === 'kesim' ? (s.opts as Partial<SheetOpts>).cut : null));
  const base = lastOpts(), add = (doc.cuts ?? []).filter(c => !have.has(c.id)).map(c => ({ id: uid('sh_'), opts: { ...base, mode: 'kesim', cut: c.id, title: '', stamp: {}, scale: 0 } as unknown as Record<string, unknown> }));
  return add.length ? [...sheets, ...add] : sheets;
}
/** 13.11: har «Kesim va fasad» chizigʻiga varaq (yangisi qoʻyilsa oʻzi qoʻshiladi) */
function syncSecSheets(doc: Project, sheets: SheetDoc[]): SheetDoc[] {
  const have = new Set(sheets.map(s => (s.opts as Partial<SheetOpts>).mode === 'siluet' ? (s.opts as Partial<SheetOpts>).sec : null));
  const base = lastOpts(), add = (doc.sections ?? []).filter(c => !have.has(c.id)).map(c => ({ id: uid('sh_'), opts: { ...base, mode: 'siluet', sec: c.id, landscape: true, title: '', stamp: {}, scale: 0 } as unknown as Record<string, unknown> }));
  return add.length ? [...sheets, ...add] : sheets;
}
/** 12.11: binolar bir nechta navbatga boʻlingan — albomga «Qurilish navbatlari ketma-ketligi» varagʻi (bitta, bor boʻlsa qoʻshilmaydi) */
const multiStage = (doc: Project) => new Set(doc.buildings.filter(b => b.floors > 0).map(b => stageOf(b, doc))).size > 1;   // 06.12 (B4): taklif navbatlari ham
function syncStageSheet(doc: Project, sheets: SheetDoc[]): SheetDoc[] {
  if (!multiStage(doc) || sheets.some(s => (s.opts as Partial<SheetOpts>).mode === 'fazalar')) return sheets;
  return [...sheets, { id: uid('sh_'), opts: { ...lastOpts(), mode: 'fazalar', title: '', stamp: {}, scale: 0 } as unknown as Record<string, unknown> }];
}
/** Avvalgi loyihalar (eski sukut toʻplami bilan): yangi namunalar va rejalar bir marta qoʻshiladi — mavjud varaqlar tegilmaydi */
/** 04.12: hisoblanadigan hajm bor (bino yoki koʻcha) — albomga «Yiriklashtirilgan smeta» varagʻi (bitta, bor boʻlsa qoʻshilmaydi).
 *  10.12 (X7): «faqat Oʻzbekiston toʻplami» sharti olib tashlandi — xorijda ham (narx kitobi × ICP, summalar dollarda; X1 da 11-qadamdan olib tashlangan edi) */
const hasCost = (doc: Project) => doc.buildings.some(b => b.floors > 0) || doc.streets.length > 0;
/** 08.12 (egasi): TIA rejimi — iqtisodiy qism yuqori darajada; albomga batafsil smeta, moliya va sezgirlik oʻrniga bitta «Moliyaviy-iqtisodiy model» varagʻi */
const tiaOn = (doc: Project) => doc.settings.cost?.mode === 'tia';
function syncCostSheet(doc: Project, sheets: SheetDoc[]): SheetDoc[] {
  if (!hasCost(doc)) return sheets;
  const add = (tiaOn(doc) ? ['tia', 'swot'] as const : ['smeta', 'moliya', 'sezgirlik', 'swot'] as const).filter(m => !sheets.some(s => (s.opts as Partial<SheetOpts>).mode === m));
  return add.length ? [...sheets, ...add.map(m => ({ id: uid('sh_'), opts: { ...lastOpts(), mode: m, title: '', stamp: {}, scale: 0 } as unknown as Record<string, unknown> }))] : sheets;
}
function upgradeSheets(doc: Project, sheets: SheetDoc[]): SheetDoc[] {
  const k = `mr-sheets-v${SET_V}:${doc.id}`;
  try { if (localStorage.getItem(k)) return sheets; localStorage.setItem(k, '1'); } catch { return sheets; }
  const sig = (o: Record<string, unknown>) => { const x = o as Partial<SheetOpts>; return `${x.mode ?? 'reja'}|${x.mode === 'siluet' ? x.sec : x.mode === 'kesim' ? x.cut : x.mode === 'shaxmatka' ? `${x.shx?.scope ?? 'bino'}:${x.shx?.bi ?? 0}:${x.shx?.insol ? 1 : 0}` : x.mode === 'qavat' || x.mode === 'uy' ? `${x.plan?.floor ?? 1}:${x.plan?.grp ?? ''}` : `${x.kind}|${x.stamp?.sheet ?? ''}|${x.svc ?? ''}`}`; };
  const have = new Set(sheets.map(s => sig(s.opts)));
  return [...sheets, ...defaultSheets(doc).filter(s => !have.has(sig(s.opts)))];
}

/** Illustrator uchun varaq (oxirgi sozlamalar bilan): har qatlam — alohida Illustrator qatlami, mm da */
export function downloadIllustrator(doc: Project, ctx: SheetCtx | null, o: SheetOpts = lastOpts()): void {
  download(`${safe(doc.name)}_${o.kind}_illustrator.svg`, layersLang(sheetSvg(doc, ctx, o, new Date(), true, tr).svg), 'image/svg+xml');
}
/**
 * 14.12 (egasi: «svg ham oʻzbekchada chiqyapti»): SVG qatlam nomlari (Illustrator / Inkscape qatlamlari) — interfeys tilida.
 * Varaq matni allaqachon tr bilan; qatlam id va yorliqlari koddagi oʻzbekcha nom edi. Oʻzbekchada — oʻzgarmaydi.
 */
/** varaq qatlami id si (koddagi, ʻ siz) → adabiy oʻzbekcha nom (tarjima kaliti) */
const SVG_LAYER: Record<string, string> = { Fon: 'Fon', Aksonometrik_namunalar: 'Aksonometrik namunalar', Atrof_binolar: 'Atrof binolari', Atrof_daraxtlar: 'Atrof daraxtlari', Atrof_suv: 'Atrof suv obyektlari', Atrof_temir_yol: 'Atrof temir yoʻli', Atrof_yashil: 'Atrof yashil hududlari', Atrof_yollar: 'Atrof yoʻllari', Avtomobil_kochalari: 'Avtomobil koʻchalari', Avtoturargoh_izlari: 'Avtoturargoh izlari', Avtoturargoh_kirishlari: 'Avtoturargoh kirishlari', Avtoturargoh_sigimi: 'Avtoturargoh sigʻimi', Avtoturargoh_yozuvlari: 'Avtoturargoh yozuvlari', Avtoturargohlar: 'Avtoturargohlar', Bekat_radiuslari: 'Bekat radiuslari', Bekatlar: 'Bekatlar', Binolar_yer_ustida: 'Binolar yer ustida', Bosh_reja_zonalari: 'Bosh reja zonalari', Buziladigan_binolar: 'Buziladigan binolar', ELU: 'ELU', Eksplikatsiya: 'Eksplikatsiya', Gipsometriya: 'Gipsometriya', Gorizontallar: 'Gorizontallar', Hovli_daraxtlari: 'Hovli daraxtlari', Hovli_yongin_yolaklari: 'Hovli yongʻin yoʻlaklari', Hovlilar: 'Hovlilar', Ijtimoiy_raqamlar: 'Ijtimoiy obyektlar raqamlari', Insolyatsiya: 'Insolyatsiya', Kadastr_uchastkalari: 'Kadastr uchastkalari', Yangi_kochaga_olingan: 'Yangi koʻchaga olinadigan yer', Olingan_yer: 'Olinadigan yer', Qaytgan_yer: 'Qaytadigan yer', Bosh_reja_kochasidagi_dahalar: 'Bosh rejadagi koʻcha ustidagi dahalar', Uchastka_chegaralari: 'Uchastka chegaralari', Loyiha_qizil_chiziqlari: 'Loyiha qizil chiziqlari', Uchastka_raqamlari: 'Uchastka raqamlari', Daha_kodlari: 'Daha kodlari', Qizil_chiziq_farqi: 'Qizil chiziq farqi', Kartogramma: 'Kartogramma', Kartogramma_jadvali: 'Kartogramma jadvali', Kelish_tomoni: 'Kelish tomoni', Kelish_zonasi: 'Kelish zonasi', Kocha_daraxtlari: 'Koʻcha daraxtlari', Kocha_toifalari: 'Koʻcha toifalari', Kochalar_qatnov_qismi: 'Koʻchalar qatnov qismi', Koordinata_tori: 'Koordinata toʻri', Koridordagi_binolar: 'Koridordagi binolar', Kvartal_chegaralari: 'Daha chegaralari', Kvartallar: 'Dahalar', Loyiha_gorizontallari: 'Loyiha gorizontallari', Loyiha_kochalari: 'Loyiha koʻchalari', Masofa_chiziqlari: 'Masofa chiziqlari', Masshtab: 'Masshtab', Mavjud_gorizontallar: 'Mavjud gorizontallar', Mavjud_ijtimoiy_obyektlar: 'Mavjud ijtimoiy obyektlar', Mavjud_kesiladi: 'Mavjud — kesiladi', Mavjud_kochiriladi: 'Mavjud — koʻchiriladi', Mavjud_moratoriy: 'Mavjud — moratoriy', Mavjud_saqlanadi: 'Mavjud — saqlanadi', Mavjud_yaqin: 'Mavjud — yaqin', Mazmun: 'Mazmun', Muallif: 'Muallif', Nol_chizigi: 'Nol chizigʻi', Ochiq_avtoturargohlar: 'Ochiq avtoturargohlar', Parsellar: 'Parsellar', Pastki_lenta: 'Pastki lenta', Piyoda_kochalari: 'Piyoda koʻchalari', Qabriston_100m: 'Qabristondan 100 m', Qavatlar_soni: 'Qavatlar soni', Qazish_maydoni: 'Qazish maydoni', Qazish_shtrixi: 'Qazish shtrixi', Qizil_chiziqlar: 'Qizil chiziqlar', Qurib_bolmaydigan: 'Qurib boʻlmaydigan joy', Radius_300m: 'Radius 300 m', Ramka: 'Ramka', SMZ_cheklovlar: 'SMZ — cheklovlar', SMZ_ishlab_chiqarish: 'SMZ — ishlab chiqarish', Sarlavha: 'Sarlavha', Shamol_guli: 'Shamol guli', Shamol_oqimi: 'Shamol oqimi', Shartli_belgilar: 'Shartli belgilar', Shimol: 'Shimol', Shtamp: 'Shtamp', Suv_muhofaza_zonasi: 'Suvni muhofaza qilish zonasi', Suv_oqimi: 'Suv oqimi', Tokish_maydoni: 'Toʻkish maydoni', Turar_joy_radiusda: 'Radiusdagi turar joy', Uchastka_chegarasi: 'Uchastka chegarasi', Vaziyat_sxemasi: 'Vaziyat sxemasi', Velo_yolaklar: 'Velosiped yoʻlaklari', Vertikal_qirqim: 'Vertikal qirqim', Vertikal_reja_yozuvlari: 'Vertikal reja yozuvlari', Xizmat_obyektlari: 'Xizmat obyektlari', Xizmat_radiuslari: 'Xizmat radiuslari', Yangi_binolar: 'Yangi binolar', Yangi_daraxtlar: 'Yangi daraxtlar', Yashil_kvartallar: 'Yashil dahalar', Yer_uchastkalari_jadvali: 'Yer uchastkalari jadvali', Yer_uchastkalari_yozuvlari: 'Yer uchastkalari yozuvlari', Zonalar: 'Zonalar' };
export function layersLang(svg: string): string {
  if (getLang() === 'uz') return svg;
  const seen = new Map<string, number>();
  return svg.replace(/<g id="([^"]+)"((?: i:layer="yes")?) inkscape:groupmode="layer" inkscape:label="([^"]+)"/g, (_m, id: string, ai: string, label: string) => {
    const t = tr(SVG_LAYER[id] ?? label.replace(/_/g, ' ')), base = t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '') || 'layer';
    const n = (seen.get(base) ?? 0) + 1; seen.set(base, n);
    return `<g id="${n > 1 ? `${base}_${n}` : base}"${ai} inkscape:groupmode="layer" inkscape:label="${t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)}"`;
  });
}

/**
 * 10.12 (egasi: «varaqlarda boshida qandaydir oyna chiqsada odam oʻzi tanlasa qaysi listlarni qoʻshmoqchi»; prototipdan A varianti):
 * albom hali yoʻq — avval «Albom tarkibi» oynasi, faqat tanlangan varaqlar yaratiladi. Albom bor — yangi turlar endi oʻzi qoʻshilmaydi
 * (upgradeSheets, smeta va navbat varaqlari — oynadan); 17.12: kesim va fasad varaqlari ham oʻzi qoʻshilmaydi, oyna boʻsh tanlov bilan ochiladi.
 * Testlar uchun: localStorage «mr-albom-tanlash» = '0' — oynasiz avvalgi sukut toʻplami (tests/e2e/fx.ts; oynaning oʻz testi — varaq_tanlash.spec.ts).
 */
const legacyAlbum = (): boolean => { try { return localStorage.getItem('mr-albom-tanlash') === '0'; } catch { return false; } };
/** Oyna katalogi: barcha sukut namunalari, binolar rejalari, kesimlar, navbatlar va iqtisodiyot varaqlari (chizilmaydi) */
function albumCatalog(doc: Project, host: SheetsHost): AlbumItem[] {
  // 11.12: shahar bosh rejasi koʻchirmasi va kadastr xaritasi (sukut toʻplamida yoʻq, 1-qadam qatlamlaridan) — vaziyat sxemasidan keyin
  const base = defaultSheets(doc), at = base.findIndex(s => (s.opts as Partial<SheetOpts>).kind === 'vaziyat') + 1, lo = lastOpts();
  const extra = (['genplan', 'kadastr', 'qizil'] as const).map(kind => ({ id: uid('sh_'), opts: { ...lo, mode: 'reja', title: '', stamp: {}, kind, scale: 0 } as unknown as Record<string, unknown> }));
  return catalogItems([...base.slice(0, at), ...extra, ...base.slice(at), ...syncCostSheet(doc, [])], albumHasOf(doc, host));
}
/** Varaqlarda qaysi maʼlumot bor: muharrirdan (tahlillar, obyektlar), hujjatdan (ijtimoiy bino, cheklov) va 1-qadam qatlamlaridan */
function albumHasOf(doc: Project, host: SheetsHost): AlbumHas {
  const ul = doc.userLayers ?? [];
  return { ...HAS_ALL, genplan: ul.some(isGenplanLayer), kadastr: ul.some(isKadastrLayer), ...(host.has?.() ?? {}), ...docHas(doc) };   // muharrir bilsa — uniki (varaq chizadigan maʼlumot)
}
/** «Yuklab toʻldirish»: muharrirda yuklab, keyin varaqlar yangi atrof bilan chiziladi (atrof — oyna ochilgandagi nusxa edi) */
const fillOf = (host: SheetsHost, after: () => void): ((k: FillKind) => Promise<FillRes>) | undefined => host.fill
  ? async k => { const r = await host.fill!(k); host.ctx = host.ctxNow?.() ?? host.ctx; after(); return r; } : undefined;
/** 17.12: akso varagʻi burchagi — 4 tomon (kamera qayerdan qaraydi) va balandlik; sukut — sahnadagi akso (225°, 39°) */
const AXO_SIDES: [number, string][] = [[225, 'Janubi-gʻarbdan'], [135, 'Janubi-sharqdan'], [315, 'Shimoli-gʻarbdan'], [45, 'Shimoli-sharqdan']];
const AXO_TILTS = [30, 39, 50, 65];
/** 17.12: akso paneli yangi koʻrinishi (qisqa roʻyxat); eski — localStorage sh-akso-ui=eski */
const aksoNew = (): boolean => { try { return localStorage.getItem('sh-akso-ui') !== 'eski'; } catch { return true; } };
const axoAng = (o: SheetOpts): { az: number; tilt: number } => ({ az: typeof o.axo?.az === 'number' ? o.axo.az : 225, tilt: typeof o.axo?.tilt === 'number' ? o.axo.tilt : 39 });
/** Sahnadagi akso burchagi (sahna akso koʻrinishida boʻlmagan boʻlsa — null, sukut qoladi) */
const sceneAxo = (host: SheetsHost): { az: number; tilt: number } | null => host.axoAngle?.() ?? null;
export function openGraphics(host: SheetsHost): void {
  if (host.doc.sheets?.length || legacyAlbum()) { openSheets(host); return; }
  const doc = host.doc, plans = planApartments(doc), houses = houseTypes(doc);
  openAlbumPick({ title: doc.name, items: albumCatalog(doc, host), cur: null, name: it => nameOf(doc, norm(it.doc.opts), plans, houses),
    fill: fillOf(host, () => {}), refresh: () => albumCatalog(doc, host),
    onDone: r => { host.save(r.sheets, [...(doc.sheetStyles ?? [])]); toast(tf('${n} varaq yaratildi', { n: r.sheets.length })); openSheets(host, r.sheets); } });
}
function openSheets(host: SheetsHost, init?: SheetDoc[]): void {
  let doc = host.doc;
  const own = doc.sheets?.map(s => ({ id: s.id, opts: s.opts }));
  let sheets: SheetDoc[] = init ?? (legacyAlbum() || !own?.length
    ? syncCostSheet(doc, syncStageSheet(doc, syncSecSheets(doc, syncCutSheets(doc, own?.length ? upgradeSheets(doc, own) : defaultSheets(doc)))))
    : own);   // 17.12 (egasi): kesim/fasad varaqlari oʻzi qoʻshilmaydi — «Albom tarkibi» orqali
  try { localStorage.setItem(`mr-sheets-v${SET_V}:${doc.id}`, '1'); } catch { /* */ }
  // 17.12 (egasi): burchagi yoʻq akso varaqlar — sahnadagi joriy aksonometriya burchagidan (avval doim sukut 225°/39° edi)
  { const g = sceneAxo(host); if (g) sheets = sheets.map(sh => { const ax = (sh.opts as Partial<SheetOpts>).axo; return (sh.opts as Partial<SheetOpts>).mode === 'akso' && ax?.az == null && !ax?.view ? { ...sh, opts: { ...sh.opts, axo: { ...(ax ?? {}), ...g } } } : sh; }); }
  let styles = [...(doc.sheetStyles ?? [])];
  let cur = Math.max(0, Math.min(sheets.length - 1, host.start ?? 0));
  let open: string | null = null, zoom = 0, loupe = false, hand = false;
  const O = (): SheetOpts => norm(sheets[cur].opts);
  /** 23.11: Toshkent daraxtlar reyestri — uchastka ichidagi daraxtlar inventarga (fayldan yuklanganlari saqlanadi, avvalgi reyestr qatori almashtiriladi) */
  let regBusy = false;
  const loadReg = async (): Promise<void> => {
    const ring = doc.site?.rings?.[0]; if (!ring?.length || !host.treeInv || regBusy) return;
    const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]), pad = 0.0004;   // ≥ TREE_NEAR
    const bb: [number, number, number, number] = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
    // server: boʻlak ≤ 0,02°, daqiqasiga ≤ 10 soʻrov (kesh boʻlmaganda) → 3 × 3 boʻlakdan oshmaydi
    if (bb[2] - bb[0] > 0.059 || bb[3] - bb[1] > 0.059) { toast(tr('Uchastka reyestr uchun juda katta')); return; }
    const inRing = (ll: [number, number]) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > ll[1]) !== (b[1] > ll[1]) && ll[0] < (b[0] - a[0]) * (ll[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    regBusy = true; toast(tr('Daraxtlar reyestri yuklanmoqda…'));
    try {
      const reg = (await loadRegistry(bb, apiBase(), fetch.bind(globalThis), ll => inRing(ll) || ringDist(ll, ring) <= TREE_NEAR)).map(t => (inRing(t.at) || ringDist(t.at, ring) <= TREE_EDGE ? t : { ...t, atrof: true as const }));   // 12.12: chegaradan 25 m gacha — faqat maket uchun
      doc = host.treeInv([...(doc.treeInv ?? []).filter(t => t.src !== 'reyestr'), ...reg]); memo.clear(); render();
      toast(tf('${n} ta daraxt reyestrdan yuklandi', { n: reg.length }));
    } catch { toast(tr('Daraxtlar reyestri javob bermadi')); } finally { regBusy = false; }
  };
  const ha = doc.site ? (() => { const r = doc.site!.rings[0]; let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2 * 111320 * 111132 * Math.cos(r[0][1] * Math.PI / 180) / 1e4; })() : 0;
  const plans = planApartments(doc), houses = houseTypes(doc);
  const axoCache = new Map<string, { url: string; picks: AxoPick[] }>();
  /** c77: akso rasmi kaliti (namuna, kamera, soya, yozuvlar, nisbat, shablon va muharrir sozlamasi) */
  const axoKey = (o: SheetOpts) => { const L = sheetLayout(o), g = axoAng(o); return `${o.axo?.look ?? 'oq'}|${o.axo?.view ?? ''}|${g.az}/${g.tilt}|${o.axo?.shadow !== false}|${o.axo?.labels === true}|${(L.vw / L.vh).toFixed(2)}|${o.gstyle ?? ''}|${axoEditKey(normAxoEdit(o.axo?.edit))}`; };
  /** c77: muharrirda tanlangan bino (faqat panel holati) va sahnadagi qatlamlar */
  let axSel: string | null = null;
  const axLayers = new Set<AxoLayerId>(host.axoLayers?.() ?? AXO_LAYER_IDS);
  const planOpt = (pl: (typeof plans)[number]) => { const bb = doc.buildings.find(b => b.id === pl.bid); return { tr, fh: doc.settings.floorHeight, fh1: bb ? bLevels(doc.settings, bb).fh1 : undefined, ant: bb && hasAntresol(doc.settings, bb) ? areaOf(bb.footprint.map(frameOf(doc.origin).toLocal)) * ANTRESOL_SHARE : undefined, bal: bb?.bal ?? null }; };
  let aptInsAt: ShxInsolAt | null | undefined;
  const aptIns = (): ShxInsolAt | null => (aptInsAt === undefined ? (aptInsAt = host.aptInsol?.() ?? null) : aptInsAt);
  const innerOf = (o: SheetOpts): SheetInner | undefined => {
    if (o.mode === 'qavat') {
      if (!plans.length) return { label: 'M —', body: (vx, vy, vw, vh) => `<text x="${vx + vw / 2}" y="${vy + vh / 2}" font-size="5" text-anchor="middle" fill="#6b6965">${tr('Turar joy seksiyalari yoʻq')}</text>` };
      // 20-band: bitta qavat rejasi + navigatsiya sxemalari + eksplikatsiya (ish chizmalaridagidek)
      const bi = Math.max(0, Math.min(plans.length - 1, (o.plan?.floor ?? 1) - 1));
      return aptSheet(doc, plans, bi, o.plan?.grp, o.plan?.look ?? 'rang', tr, planOpt);
    }
    if (o.mode === 'shaxmatka') return shxSheet(doc, plans, { scope: o.shx?.scope ?? 'bino', bi: o.shx?.bi ?? 0, cell: o.shx?.cell ?? 'toliq', insol: o.shx?.insol === true }, tr, o.shx?.insol ? aptIns() : null, planOpt);
    if (o.mode === 'uy') {
      // 02.11: past qavatli uy rejasi (core/lowplan) — tur va qavat; katakka sigʻdiriladi
      const T = houses[Math.max(0, Math.min(houses.length - 1, (o.plan?.floor ?? 1) - 1))];
      if (!T) return { label: 'M —', body: (vx, vy, vw, vh) => `<text x="${vx + vw / 2}" y="${vy + vh / 2}" font-size="5" text-anchor="middle" fill="#6b6965">${tr('Past qavatli uylar yoʻq')}</text>` };
      const fl = Math.max(1, Math.min(T.floors, o.plan?.grp ?? 1)), name = `${tr(T.name)} · ${tf('${n}-qavat', { n: fl })}`;
      const P = housePlan(T.ring, T.floors, fl, { style: T.hovli ? 'milliy' : 'zamonaviy', plot: T.plot, north: [0, 1], edit: doc.buildings.find(b => b.id === T.bid)?.house ?? {} });
      if (!P) return { label: 'M —', name, body: () => '' };
      const r = housePlanSvg(P, T.ring, T.plot, { scale: 100, title: name, north: [0, 1], label: tr, joint: T.joint }), inner = r.svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
      return { label: `${T.n} ${tr('uy')}`, name, body: (vx, vy, vw, vh) => `<svg x="${vx}" y="${vy}" width="${vw}" height="${vh}" viewBox="0 0 ${r.widthMm.toFixed(1)} ${r.heightMm.toFixed(1)}" preserveAspectRatio="xMidYMid meet">${inner}</svg>` };
    }
    if (o.mode === 'kesim') { const L = sheetLayout(o); return cutSheet(doc, o.cut, tr, L.vw, L.vh); }
    if (o.mode === 'siluet') { const L = sheetLayout(o); const w = o.silTahlil ? host.wind?.() : null; return silSheet(doc, host.ctx, o.sec, tr, L.vw, L.vh, o.silStyle ?? 'kesim', { vex: o.silVex ?? 1, tahlil: o.silTahlil === true, wind: w ? { dir: w.dir, prevailing: w.prevailing, mean: w.mean } : null }); }
    if (o.mode === 'fazalar') return stageSheet(doc, tr);
    if (o.mode === 'smeta') return costSheet(host.cost?.() ?? null, tr);
    if (o.mode === 'moliya') return feasSheet(host.feas?.() ?? null, tr);
    if (o.mode === 'sezgirlik') return sensSheet(host.sens?.() ?? null, tr);
    if (o.mode === 'swot') return swotSheet(host.swot?.() ?? null, tr);
    if (o.mode === 'tia') return tiaSheet(host.tia?.() ?? null, tr);
    if (o.mode === 'akso') {
      const L = sheetLayout(o), key = axoKey(o), ed = normAxoEdit(o.axo?.edit);
      let shot = axoCache.get(key);
      if (!shot && host.axo) { const url = host.axo(o.axo?.look ?? 'oq', o.axo?.view, o.axo?.shadow !== false, L.vw / L.vh, o.axo?.labels === true, o.gstyle, ed, axoAng(o)); shot = { url, picks: host.axoPicks?.() ?? [] }; axoCache.set(key, shot); }
      const url = shot?.url;
      // c77: loyiha binolariga aniq rang berilgan boʻlsa — uslub 4–6 legendasi (sinf ranglari) notoʻgʻri boʻlib qoladi, koʻrsatilmaydi
      const lg = ed?.col?.loyiha ? [] : host.axoLegend?.(o.axo?.look ?? 'oq') ?? [];
      return { label: 'M —', body: (vx, vy, vw, vh) => (url ? `<image data-axo-img="1" href="${url}" x="${vx}" y="${vy}" width="${vw}" height="${vh}" preserveAspectRatio="xMidYMid meet"/>` : '') + axoLegendSvg(o.axo?.look, lg, vx, vy, vh) };
    }
    return undefined;
  };
  let lastInner: SheetInner | undefined; const innerLabel = new WeakMap<SheetResult, string>();
  // 02.11 (egasi: «Varaqlarda qotish juda kuchli»): varaq natijasi kesh — sozlamasi, oʻrni va soni oʻzgarmaguncha qayta chizilmaydi
  // (avval roʻyxat har bosishda barcha varaqlarni toʻliq qayta chizardi — masshtab va ogohlantirish belgisi uchun)
  let svcData: SheetSvc[] | undefined;
  const svcs = (): SheetSvc[] => (svcData ??= host.svc?.() ?? []);
  let gradeData: SheetCtx['grade'] | undefined;   // 01.12: bir marta olinadi (hisob ≈ 1 s gacha)
  const ctxOf = (o: SheetOpts): SheetCtx | null => {
    const GM = o.kind === 'issiq' || o.kind === 'hand' || o.kind === 'twi';
    const GV = o.kind === 'vertikal' || o.kind === 'kartogramma';
    // 11.12: bosh reja va kadastr varaqlari — atrof yuklanmagan boʻlsa ham (avval «yuklanmagan» chiqardi); qatlam oyna ochilgandan keyin yuklangan boʻlishi mumkin
    if ((o.kind === 'genplan' || o.kind === 'kadastr' || o.kind === 'qizil') && host.layersNow) return { ...(host.ctx ?? { buildings: [], roads: [], rails: [], water: [], waterways: [], green: [], trees: [] }), ...host.layersNow() };
    if (o.kind !== 'xizmat' && o.kind !== 'ijtimoiy' && o.kind !== 'insol' && o.kind !== 'shamol' && !GM && !GV) return host.ctx;
    const base = host.ctx ?? { buildings: [], roads: [], rails: [], water: [], waterways: [], green: [], trees: [] };
    if (GV) return { ...base, grade: (gradeData === undefined ? (gradeData = host.grade?.() ?? null) : gradeData) };
    if (GM) return { ...base, gmap: host.gmap?.(o.kind as 'issiq' | 'hand' | 'twi') ?? null };
    return o.kind === 'insol' ? { ...base, insol: host.insol?.() ?? null } : o.kind === 'shamol' ? { ...base, wind: host.wind?.() ?? null } : { ...base, svc: svcs() };
  };
  const memo = new Map<string, { r: SheetResult; inner: SheetInner | undefined }>();
  const mkey = (o: SheetOpts, i: number, total = sheets.length) => `${i}|${total}|${JSON.stringify(o)}`;
  /** total — albomdagi varaqlar soni (11.12: PDF da maʼlumoti yoʻq varaqlar chiqariladi — raqam va «N / M» qolganlar boʻyicha) */
  const run = (o: SheetOpts, i = cur, total = sheets.length): SheetResult => {
    const k = mkey(o, i, total), c = memo.get(k); if (c) { lastInner = c.inner; return c.r; }
    const st = o.stamp ?? {}; const r = sheetSvg(doc, ctxOf(o), { ...o, stamp: { ...st, author: st.author || acct()?.name || '', num: st.num || `MR-${String(i + 1).padStart(2, '0')}`, index: i + 1, total } }, new Date(), false, tr, (lastInner = innerOf(o))); r.svg = trSvg(r.svg); innerLabel.set(r, lastInner?.label ?? '');
    r.svg = stripNormRefs(r.svg, !!o.show?.normRefs);   // 11.12 (albom tekshiruvi 6): meʼyor havolalari — bezak yoqilganda; talqin izohlari — hech qachon
    if (memo.size > 200) memo.clear(); memo.set(k, { r, inner: lastInner }); return r; };
  // 10.12 (egasi: «qotib ancha vaqtni olyapti»): boshqa varaqlar endi fonda chizilmaydi (avval har varaq — xizmat radiuslari, vertikal reja,
  // HAND/TWI hisobi bilan — «!» belgisi uchun boʻsh vaqtda chizilardi). Masshtab va «!» — ochilgan (keshdagi) varaqlar uchun.
  const peek = (i: number): SheetResult | null => memo.get(mkey(norm(sheets[i].opts), i))?.r ?? null;
  let last = run(O());

  /** 11.11: «Bir xil kulrang» tusi — tayyor namunalar (och → toʻq) va istalgan HEX (ilovaning rang tanlash oynasi; native input yoʻq) */
  /**
   * Rang namunalari qatori (11.11 «Kulrang tusi» komponenti, c77 da umumlashtirildi): tayyor namunalar va istalgan HEX —
   * ilovaning rang tanlash oynasi (native input yoʻq). cur — joriy rang (null — andoza, hech biri tanlanmagan).
   */
  const swRow = (a: { id: string; attr: string; hexId: string; title: string; cp?: string; sw: string[]; cur: string | null; put: (c: string) => void; live?: (c: string) => void }): HTMLElement => {
    const prev = h('i', { style: `background:${a.cur ?? 'transparent'}` });
    const anyB: HTMLElement = h('button', { class: 'pg-any', id: a.hexId, type: 'button', 'aria-pressed': !!a.cur && !a.sw.includes(a.cur), title: tr('Istalgan rang (HEX)'),
      onclick: () => openColor(anyB, a.cur ?? a.sw[0], { title: a.cp ?? a.title, swatches: a.sw, onChange: v => { prev.style.background = v; a.live?.(v); }, onDone: v => a.put(v), onCancel: v => { prev.style.background = a.cur ?? 'transparent'; a.live?.(v); } }) }, prev, 'HEX');
    return h('div', { class: 'pg', id: a.id, role: 'radiogroup', 'aria-label': a.title },
      ...a.sw.map(c => h('button', { class: 'pg-sw', type: 'button', role: 'radio', [`data-${a.attr}`]: c, 'aria-checked': c === a.cur, 'aria-pressed': c === a.cur, 'aria-label': c, title: c, style: `background:${c}`, onclick: () => a.put(c) })),
      anyB);
  };
  const greyPick = (o: SheetOpts): HTMLElement => {
    const cur = parcelGrey(o.parcelGrey), put = (c: string) => set({ parcelGrey: c === PARCEL_GREY ? undefined : c });
    const val = h('code', { id: 'shPGreyV' }, cur);
    return h('div', { class: 'field pg-field' }, h('label', {}, tr('Kulrang tusi')),
      swRow({ id: 'shPGrey', attr: 'grey', hexId: 'shPGreyHex', title: tr('Kulrang tusi'), cp: tr('Parsellar rangi'), sw: PARCEL_GREYS, cur, put, live: v => { val.textContent = v; } }),
      h('span', { class: 't-small' }, tr('och → toʻq'), ' · ', val));
  };
  /* ---------- 17.12 (egasi, E varianti): akso varagʻi paneli — qisqa roʻyxat, har boʻlim ichkariga kiradi ----------
   * Boshqaruvlar oʻzgarmaydi (hech biri olib tashlanmagan) — faqat guruhlanadi: renderSide0 elementlariga data-akg yorligʻi,
   * keyingi yorliqsiz elementlar oldingisiga tegishli. «hide» — aksoga taʼsir qilmaydigan (masshtab). Eski koʻrinish: localStorage sh-akso-ui=eski */
  let aksoSub: string | null = null, aksoSubCur = -1;
  const AKSO_GRP = [['tur', 'Varaq turi'], ['namuna', 'Namuna'], ['kamera', 'Kamera'], ['qatlam', 'Qatlamlar va ranglar'], ['bino', 'Binolar'], ['yozuv', 'Yozuvlar'], ['shablon', 'Grafika shabloni'], ['varaq', 'Varaq va shtamp']] as const;
  const AKSO_LOOK: Record<string, string> = { oq: 'Oq maket', funksiya: 'Funksiya ranglari', fasad: 'Fasadlar', figura: 'Figura-fon', qoralama: 'Qoralama', qavatlilik: 'Qavatlilik', kontekst: 'Loyiha va kontekst', demontaj: 'Saqlanadi va buziladi' };
  const aksoVal = (o: SheetOpts, k: string): string => {
    const e = normAxoEdit(o.axo?.edit) ?? {}, g = axoAng(o), v = (host.views ?? []).find(x => x.id === o.axo?.view);
    switch (k) {
      case 'tur': return tr('Aksonometriya');
      case 'namuna': return tr(AKSO_LOOK[o.axo?.look ?? 'oq'] ?? 'Oq maket');
      case 'kamera': return v ? v.name : `${g.az}° · ${g.tilt}°`;
      case 'qatlam': { const n = (e.hide?.length ?? 0) + Object.keys(e.col ?? {}).length + (e.trees ? 1 : 0); return n ? tf('${n} oʻzgarish', { n }) : tr('andoza'); }
      case 'bino': { const m = AXO_MATS.find(x => x.id === e.mat), nb = Object.keys(e.bld ?? {}).length; return `${tr(m?.name ?? 'Namuna')}${nb ? ` · ${nb}` : ''}`; }
      case 'yozuv': { const n = (o.axo?.labels ? 1 : 0) + Object.values(e.roof ?? {}).filter(Boolean).length; return n ? `${n}` : tr('oʻchiq'); }
      case 'shablon': return tr(gstyleById(o.gstyle).name);
      case 'varaq': return o.paper === 'fit' ? tr('Moslash') : `${o.paper} · ${tr(o.landscape ? 'Yotiq' : 'Tik')}`;
    }
    return '';
  };
  function aksoList(o: SheetOpts): void {
    const sc = side.querySelector('.sh-scroll'); if (!sc) return;
    if (aksoSubCur !== cur) { aksoSub = null; aksoSubCur = cur; }
    const groups = new Map<string, Element[]>(); let g = 'tur';
    for (const el of [...sc.children]) { const t = el.getAttribute('data-akg'); if (t) g = t; if (!groups.has(g)) groups.set(g, []); groups.get(g)!.push(el); }
    const sub = aksoSub && groups.has(aksoSub) ? aksoSub : null;
    side.querySelector('.sh-head')?.classList.add('cmp');
    const CHEV = '<path d="M9 6l6 6-6 6"/>';
    if (!sub) {
      sc.replaceChildren(h('div', { class: 'group sh-akso', id: 'shAksoList' }, ...AKSO_GRP.filter(([k]) => groups.has(k)).map(([k, t]) =>
        h('button', { class: 'li frow', type: 'button', 'data-akso': k, onclick: () => { aksoSub = k; open = k === 'qatlam' || k === 'bino' ? 'axo' : null; renderSide(); drawSel(); const s2 = side.querySelector('.sh-scroll'); if (s2) s2.scrollTop = 0; } },
          h('span', { class: 'k' }, tr(t)), h('span', { class: 'v t-small' }, aksoVal(o, k)), svgIcon(CHEV)))));
      return;
    }
    const title = AKSO_GRP.find(([k]) => k === sub)![1];
    sc.replaceChildren(
      h('button', { class: 'btn btn-sm btn-ghost sh-akso-back', id: 'shAksoBack', type: 'button', onclick: () => { aksoSub = null; open = null; axSel = null; renderSide(); drawSel(); } }, svgIcon('<path d="M15 6l-6 6 6 6"/>'), tr('Aksonometriya')),
      h('div', { class: 'sh-akso-h', 'data-akso-sub': sub }, tr(title)),
      ...(groups.get(sub) ?? []));
  }
  /** Rasm ustidagi kompas: nuqtani sudrab kamera tomonini tanlash (qoʻyib yuborilganda rasm qayta olinadi) */
  const comp = h('div', { class: 'sh-compass', id: 'shCompass', hidden: true });
  function drawCompass(o: SheetOpts): void {
    const on = o.mode === 'akso' && aksoNew() && !(host.views ?? []).some(v => v.id === o.axo?.view);
    comp.hidden = !on; if (!on) return;
    const g = axoAng(o), R = 24, a = g.az * Math.PI / 180, x = 30 + Math.sin(a) * R, y = 30 - Math.cos(a) * R;
    comp.innerHTML = `<svg width="60" height="60" viewBox="0 0 60 60" role="img" aria-label="${tr('Kamera burchagi')}"><circle cx="30" cy="30" r="27" fill="var(--grouped,#f7f6f3)" stroke="var(--hairline,#ddd)"/><text x="30" y="11" font-size="8" text-anchor="middle" fill="currentColor" opacity=".6">${tr('Sh')}</text><line x1="30" y1="30" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-width="2"/><circle data-cknob="1" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="currentColor"/><circle cx="30" cy="30" r="2.5" fill="currentColor"/></svg><span><b data-cval="1">${g.az}° · ${g.tilt}°</b><span class="t-small">${tr('nuqtani sudrang')}</span></span>`;
  }
  { let drag = false, az = 0;
    const at = (e: PointerEvent) => { const r = comp.querySelector('svg')!.getBoundingClientRect(); return Math.round(((Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180 / Math.PI + 360) % 360) / 5) * 5 % 360; };
    comp.addEventListener('pointerdown', e => { if (!(e.target as Element).closest('svg')) return; drag = true; comp.setPointerCapture(e.pointerId); az = at(e); e.preventDefault(); });
    comp.addEventListener('pointermove', e => { if (!drag) return; az = at(e); const o = O(), g = axoAng(o), k = comp.querySelector('[data-cknob]') as SVGCircleElement | null, l = comp.querySelector('line'), a = az * Math.PI / 180, x = 30 + Math.sin(a) * 24, y = 30 - Math.cos(a) * 24;
      k?.setAttribute('cx', x.toFixed(1)); k?.setAttribute('cy', y.toFixed(1)); l?.setAttribute('x2', x.toFixed(1)); l?.setAttribute('y2', y.toFixed(1)); const t = comp.querySelector('[data-cval]'); if (t) t.textContent = `${az}° · ${g.tilt}°`; });
    comp.addEventListener('pointerup', () => { if (!drag) return; drag = false; const o = O(); set({ axo: { ...(o.axo ?? {}), view: undefined, az, tilt: axoAng(o).tilt } }); }); }
  /* 17.12 (egasi): akso varagʻida kamera burchagi — qaysi tomondan qarash (4 burchak, ±15°), balandlik, sahnadan olish yoki saqlangan koʻrinish */
  const axoAngleUi = (o: SheetOpts): HTMLElement[] => {
    const tile = (attrs: Record<string, unknown>, t: string, sub: string) => h('button', { class: 'tile', title: sub || null, ...attrs }, h('b', {}, t), sub ? h('span', { class: 'sub' }, sub) : '');
    const g = axoAng(o), byView = !!o.axo?.view && (host.views ?? []).some(v => v.id === o.axo?.view);
    const setAng = (az: number, tilt = g.tilt) => set({ axo: { ...(o.axo ?? {}), view: undefined, az: ((Math.round(az) % 360) + 360) % 360, tilt } });
    const scn = host.axoAngle?.() ?? null;
    return [
      h('div', { class: 'glabel', 'data-akg': 'kamera' }, h('span', {}, tr('Kamera burchagi')), h('span', { id: 'shAxAngV' }, byView ? tr('saqlangan koʻrinish') : `${g.az}° · ${g.tilt}°`)),
      h('div', { class: 'tiles c2', id: 'shAxSide', role: 'radiogroup', 'aria-label': tr('Qaysi tomondan') }, ...AXO_SIDES.map(([az, t]) => tile({ 'data-az': az, role: 'radio', 'aria-pressed': !byView && g.az === az, onclick: () => setAng(az) }, tr(t), `${az}°`))),
      h('div', { class: 'row', style: 'gap:6px' },
        h('button', { class: 'btn btn-sm', id: 'shAxL', type: 'button', title: tr('Chapga 15° burish'), onclick: () => setAng(g.az - 15) }, '↺ 15°'),
        h('button', { class: 'btn btn-sm', id: 'shAxR', type: 'button', title: tr('Oʻngga 15° burish'), onclick: () => setAng(g.az + 15) }, '↻ 15°'),
        h('button', { class: 'btn btn-sm', id: 'shAxScene', type: 'button', disabled: !scn, title: scn ? `${scn.az}° · ${scn.tilt}°` : tr('Sahnada aksonometriya koʻrinishi tanlanmagan'), onclick: () => { if (scn) setAng(scn.az, scn.tilt); } }, tr('Sahnadagidek'))),
      h('div', { class: 'glabel' }, h('span', {}, tr('Balandlik'))),
      h('div', { class: 'seg sm', id: 'shAxTilt', role: 'group', 'aria-label': tr('Balandlik') }, ...AXO_TILTS.map(t => h('button', { 'data-tilt': t, 'aria-pressed': !byView && g.tilt === t, onclick: () => setAng(g.az, t) }, `${t}°`))),
      h('div', { class: 'field' }, h('label', {}, tr('Saqlangan koʻrinish')), dropdown({ id: 'shView', 'aria-label': tr('Saqlangan koʻrinish'), onchange: v => set({ axo: { ...(o.axo ?? {}), view: v || undefined } }) }, [{ value: '', label: tr('Yoʻq — burchak boʻyicha'), selected: !byView }, ...(host.views ?? []).map(v => ({ value: v.id, label: v.name, selected: o.axo?.view === v.id }))])),
      h('span', { class: 't-small' }, tr('Burchak shu varaqda saqlanadi. «Sahnadagidek» — sahnada aylantirgan joriy koʻrinishni oladi. Rasm sahnadan olinadi (masshtabsiz).'))];
  };
  const set = (patch: Partial<SheetOpts>) => { const o = { ...O(), ...patch }; sheets[cur] = { ...sheets[cur], opts: o as unknown as Record<string, unknown> }; persist(); render(); };
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(O())); } catch { /* */ } host.save(sheets, styles); };

  /* ---------- karkas ---------- */
  const wrap = h('div', { class: 'gx sh', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr('Varaqlar') });
  const head = h('header', { class: 'sh-top glassbar' });
  const list = h('aside', { class: 'sh-list' });
  const side = h('aside', { class: 'gx-side sh-side' });
  const info = h('div', { class: 'gx-info sh-info' });
  const view = h('div', { class: 'gx-view sh-view', id: 'gxView' });
  const tools = h('div', { class: 'sh-tools glassbar', role: 'toolbar', 'aria-label': tr('Koʻrinish') });
  const lens = h('div', { class: 'sh-loupe', hidden: true });
  wrap.append(head, h('div', { class: 'sh-body' }, list, side, h('main', { class: 'gx-main sh-main' }, info, view, lens, tools, comp)));
  // 22.11: «Koʻcha profili» varagʻi Koʻchasoz grafikasini ishlatadi — u tayyor boʻlganda varaqlar qayta chiziladi
  let rKs = 0;
  const offKs = onKsReady(() => { if (rKs) return; rKs = requestAnimationFrame(() => { rKs = 0; memo.clear(); render(); }); });
  /** 22.12: koʻcha kesimini Koʻchasoz yashirin chizadi — eksport uni kutadi, faylga «chizilmoqda…» yozuvi tushmasin */
  const tayyor = async (): Promise<void> => { const k = await ksIdle(); if ((k || rKs) && wrap.isConnected) { cancelAnimationFrame(rKs); rKs = 0; memo.clear(); render(); } };
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); offKs(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target as HTMLElement)?.closest?.('input,select')) { if (albumJob) { albumJob.stop = true; return; } const m = wrap.querySelector('.sh-menu'); if (m) m.remove(); else close(); } };

  /* ---------- koʻrinish (zoom) ---------- */
  const PX = 96 / 25.4;
  const fitZ = () => { const r = view.getBoundingClientRect(); return Math.max(0.05, Math.min((r.width - 48) / (last.widthMm * PX), (r.height - 48) / (last.heightMm * PX))); };
  const applyZoom = () => {
    const z = zoom || fitZ(), s = view.querySelector('svg') as SVGSVGElement | null; if (!s) return;
    s.style.width = `${last.widthMm * PX * z}px`; s.style.height = `${last.heightMm * PX * z}px`;
    zT.textContent = `${Math.round(z * 100)} %`;
  };
  const zT = h('span', { class: 't-small num', style: 'min-width:46px;text-align:center' });
  const tb = (label: string, icon: string, fn: () => void, attrs: Record<string, unknown> = {}) => h('button', { class: 'rb', 'aria-label': label, title: label, onclick: fn, ...attrs }, svgIcon(icon));
  tools.append(
    tb(tr('Kichraytirish'), '<path d="M5 12h14"/>', () => { zoom = (zoom || fitZ()) / 1.25; applyZoom(); }),
    zT,
    tb(tr('Kattalashtirish'), IC.plus, () => { zoom = (zoom || fitZ()) * 1.25; applyZoom(); }),
    h('span', { class: 'sepv' }),
    h('button', { class: 'btn btn-sm btn-ghost', id: 'z100', onclick: () => { zoom = 1; applyZoom(); } }, '100 %'),
    h('button', { class: 'btn btn-sm btn-ghost', id: 'zFit', onclick: () => { zoom = 0; applyZoom(); } }, tr('Moslash')),
    h('span', { class: 'sepv' }),
    tb(tr('Lupa (100 %)'), '<path d="M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M15.5 15.5L20 20"/>', () => { loupe = !loupe; lens.hidden = !loupe; syncTools(); }, { id: 'zLoupe' }),
    tb(tr('Qoʻl — surish'), '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3 14.5a1.5 1.5 0 0 1 2.4-1.8L8 15"/>', () => { hand = !hand; syncTools(); }, { id: 'zHand' }));
  const syncTools = () => { tools.querySelector('#zLoupe')?.setAttribute('aria-pressed', String(loupe)); tools.querySelector('#zHand')?.setAttribute('aria-pressed', String(hand)); view.classList.toggle('hand', hand); };
  // qoʻl bilan surish
  let drag: { x: number; y: number; l: number; t: number } | null = null;
  view.addEventListener('pointerdown', e => { if (!hand) return; drag = { x: e.clientX, y: e.clientY, l: view.scrollLeft, t: view.scrollTop }; view.setPointerCapture(e.pointerId); });
  view.addEventListener('pointermove', e => {
    if (drag) { view.scrollLeft = drag.l - (e.clientX - drag.x); view.scrollTop = drag.t - (e.clientY - drag.y); }
    if (loupe) {
      const s = view.querySelector('svg'); if (!s) return; const r = s.getBoundingClientRect(), mr = wrap.querySelector('.sh-main')!.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; if (fx < 0 || fx > 1 || fy < 0 || fy > 1) { lens.style.opacity = '0'; return; }
      lens.style.opacity = '1'; lens.style.left = `${e.clientX - mr.left - 90}px`; lens.style.top = `${e.clientY - mr.top - 90}px`;
      const W = last.widthMm * PX, H = last.heightMm * PX, c = lens.firstElementChild as HTMLElement | null;
      if (c) { c.style.width = `${W}px`; c.style.height = `${H}px`; c.style.transform = `translate(${90 - fx * W}px, ${90 - fy * H}px)`; }
    }
  });
  view.addEventListener('pointerup', () => { drag = null; });

  /* ---------- header ---------- */
  const checksBtn = h('button', { class: 'chip sh-checks', id: 'shChecks', onclick: (e: Event) => { e.stopPropagation(); showChecks(); } });
  const dl = h('button', { class: 'btn', id: 'gxDl', onclick: (e: Event) => { e.stopPropagation(); menu(); } }, ...icl('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', tr('Yuklab olish')));
  const toCh = h('button', { class: 'btn btn-primary', id: 'shToCh', disabled: !host.toChizmadon, title: host.toChizmadon ? '' : tr('Chizmadon — keyingi bosqichda'), onclick: async () => { await tayyor(); const o = O(), r = run({ ...o, show: { ...o.show, title: false, legend: false, plotTable: false, stamp: false, situation: false, frame: false } }); persist(); const nm = sheetName(cur); close(); host.toChizmadon?.(r.svg, nm, o.mode === 'akso' ? 0 : r.scale, o.mode === 'qavat' ? (lastInner as { north?: number } | undefined)?.north : -(o.rot ?? 0)); } }, tr('Chizmadonga'));
  head.append(
    h('button', { class: 'btn btn-ghost icon-btn', 'aria-label': tr('Master rejaga qaytish'), title: tr('Master rejaga qaytish'), onclick: close }, svgIcon('<path d="M15 6l-6 6 6 6"/>')),
    h('span', { class: 'brand' }, logoSvg(18), h('b', {}, 'Archemistry Lab')), h('span', { class: 'svcbadge', 'data-svc': 'mr' }, h('i', { class: 'bl' }), tr('Master reja')),
    h('span', { class: 'sh-name' }, `${doc.name} · ${tr('Varaqlar')}`), h('span', { class: 'spacer' }),
    checksBtn, h('button', { class: 'btn btn-ghost', id: 'gxClose', onclick: close }, tr('Yopish (Esc)')));

  const sheetName = (i: number) => nameOf(doc, norm(sheets[i].opts), plans, houses);

  /* ---------- menyular ---------- */
  function popMenu(anchor: HTMLElement, items: (HTMLElement | string)[]): void {
    wrap.querySelector('.sh-menu')?.remove();
    const m = h('div', { class: 'menu sh-menu', role: 'menu' }, ...items);
    m.addEventListener('click', e => e.stopPropagation());
    wrap.append(m);
    const r = anchor.getBoundingClientRect(), mh = m.offsetHeight;
    m.style.left = `${Math.min(r.left, innerWidth - m.offsetWidth - 8)}px`; m.style.top = `${r.top - mh - 6 > 8 ? r.top - mh - 6 : r.bottom + 6}px`;
    setTimeout(() => document.addEventListener('click', () => m.remove(), { once: true }), 0);
  }
  const mi = (id: string, t: string, fn: () => void, tag = '') => h('button', { id, role: 'menuitem', onclick: () => { wrap.querySelector('.sh-menu')?.remove(); fn(); } }, h('span', {}, t), tag ? h('span', { class: 'chip ok', style: 'height:18px;font-size:10px' }, tag) : '');
  const png = async (dpi: number): Promise<void> => {
    await tayyor();
    const img = new Image(), url = URL.createObjectURL(new Blob([last.svg], { type: 'image/svg+xml' })), o = O();
    img.onload = () => {
      const W = Math.round(last.widthMm / 25.4 * dpi), H = Math.round(last.heightMm / 25.4 * dpi);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(img, 0, 0, W, H); URL.revokeObjectURL(url);
      c.toBlob(b => b ? download(`${safe(doc.name)}_${o.kind}_${dpi}dpi.png`, b) : toast(tr('PNG yaratilmadi')), 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast(tr('PNG yaratilmadi')); };
    img.src = url;
  };
  const pdfOne = async (): Promise<void> => { toast(tr('PDF tayyorlanmoqda…')); await tayyor(); svgPdf([last], `${safe(doc.name)}_${O().kind}.pdf`).catch(e => toast(`PDF: ${(e as Error).message}`)); };
  /**
   * 10.12 (egasi: «ha» — albom PDF ni boʻlaklab chizish): avval hamma varaq bitta uzun vazifada chizilardi (xizmat radiuslari, vertikal reja,
   * HAND/TWI hisobi bilan) — oyna qotib qolardi. Endi varaqlar bittadan, har biridan keyin brauzerga navbat berib chiziladi; jarayon va
   * «Bekor qilish» koʻrinadi (Esc ham). Navbat — setTimeout emas (fon tabida 1 s gacha choʻziladi), scheduler.yield / MessageChannel.
   * Chizish davomida varaqlar roʻyxati yopiq (pardasi bor) — tartib oʻzgarmaydi. Keyin PDF avvalgidek (svgPdf: darvoza, boʻlaklar).
   */
  let albumJob: { stop: boolean } | null = null;
  /** jarayon pardasi: sarlavha, «N / M …», chiziq, nom, «Bekor qilish» (job.stop) */
  const busyPane = (title: string, job: { stop: boolean }) => {
    const cnt = h('span', { class: 'sh-busy-n num', id: 'shBusyN' }), nm = h('span', { class: 't-small sh-busy-nm' }), bar = h('i');
    const el = h('div', { class: 'sh-busy', id: 'shBusy', role: 'status', 'aria-live': 'polite' },
      h('div', { class: 'sh-busy-box' }, h('b', {}, title), cnt, h('div', { class: 'sh-busy-bar' }, bar), nm,
        h('button', { type: 'button', class: 'btn btn-sm', id: 'shBusyStop', onclick: () => { job.stop = true; } }, tr('Bekor qilish'))));
    wrap.append(el);
    return { el, set: (text: string, part: number, name = '') => { cnt.textContent = text; bar.style.width = `${Math.round(part * 100)}%`; nm.textContent = name; } };
  };
  const pdfAll = async (): Promise<void> => {
    if (albumJob) return;
    // 11.12 (albom tekshiruvi 5, egasi): maʼlumoti yoʻq varaq (relyef, obyekt, bekat… yoʻq) mijoz albomiga kirmaydi — ilovada koʻrsatma bilan qoladi
    const has = albumHasOf(doc, host), keepI = sheets.map((_, i) => i).filter(i => !offReason(sheets[i].opts, has)), skipped = sheets.length - keepI.length;
    if (!keepI.length) { toast(tr('Albomda maʼlumoti bor varaq yoʻq')); return; }
    const job: { stop: boolean } = { stop: false }, n = keepI.length, pages: SheetResult[] = [], keep = lastInner, file = `${safe(doc.name)}_albom.pdf`;
    const show = (p: ReturnType<typeof busyPane>, i: number) => p.set(tf('${i} / ${n} varaq chizildi', { i, n }), i / n, i < n ? sheetName(keepI[i]) : '');
    albumJob = job; const pane = busyPane(tr('Albom tayyorlanmoqda…'), job); show(pane, 0);
    try {
      await uiTurn();
      for (let i = 0; i < n; i++) {
        if (job.stop || !wrap.isConnected) { if (wrap.isConnected) toast(tr('Albom bekor qilindi')); return; }
        show(pane, i); await uiTurn();
        const o = norm(sheets[keepI[i]].opts); let r = run(o, i, n);
        if (/data-ks-wait/.test(r.svg) && await ksIdle()) { memo.clear(); r = run(o, i, n); }   // koʻcha kesimi chizilib boʻlguncha
        pages.push(r);
      }
      show(pane, n);
    } catch (e) { toast(`PDF: ${(e as Error).message}`); return; }
    finally { lastInner = keep; pane.el.remove(); if (job.stop || !pages.length || pages.length < n) albumJob = null; }
    // 10.12: PDF bosqichi ham boʻlaklab (ui/pdf.ts) — parda darvozadan (toza / belgili fayl oynasi) keyin, birinchi sahifada chiqadi
    let pdfPane: ReturnType<typeof busyPane> | null = null;
    try {
      await svgPdf(pages, file, undefined, (d, t) => {
        if (job.stop || !wrap.isConnected) return false;
        pdfPane ??= busyPane(tr('PDF tayyorlanmoqda…'), job);
        pdfPane.set(tf('${i} / ${n} sahifa PDF ga yozildi', { i: d, n: t }), d / t);
      });
      if (job.stop) toast(tr('Albom bekor qilindi'));
      else if (skipped) toast(tf('${n} ta varaq maʼlumot yoʻqligi uchun albomga kirmadi', { n: skipped }));
    } catch (e) { toast(`PDF: ${(e as Error).message}`); }
    finally { (pdfPane as ReturnType<typeof busyPane> | null)?.el.remove(); albumJob = null; }
  };
  function menu(): void {
    popMenu(dl, [h('div', { class: 'mh' }, tr('Yuklab olish · joriy varaq')),
      mi('gxPdf', tr('PDF — vektor'), () => void pdfOne()),
      mi('gxSvg', tr('SVG — qatlamlar bilan'), () => void tayyor().then(() => download(`${safe(doc.name)}_${O().kind}.svg`, layersLang(last.svg), 'image/svg+xml'))),
      mi('gxAi', tr('Adobe Illustrator uchun (SVG)'), () => downloadIllustrator(doc, host.ctx, O())),
      mi('gxPng', 'PNG 150 dpi', () => void png(150)), mi('gxPng3', 'PNG 300 dpi', () => void png(300)),
      mi('gxDxf', tr('DXF — chiziqlar'), () => host.dxf()),
      h('hr'), h('div', { class: 'mh' }, tr('Hamma varaqlar')),
      mi('gxAlbum', tf('Albom — PDF (${n} varaq)', { n: sheets.length }), () => { void pdfAll(); })]);
  }
  function showChecks(): void {
    const ch = sheetChecks(last, O(), tr);
    popMenu(checksBtn, [h('div', { class: 'mh' }, tr('Varaq tekshiruvi')),
      ...ch.map(c => h('button', { role: 'menuitem', 'data-check': c.id, onclick: () => { wrap.querySelector('.sh-menu')?.remove(); open = c.id === 'labels' ? 'lbl' : c.id === 'stamp' ? 'stamp' : c.id === 'text' ? 'deco' : null; renderSide(); side.querySelector(`[data-sec=${c.id === 'scale' || c.id === 'fit' ? 'sheet' : c.id === 'labels' ? 'lbl' : c.id === 'stamp' ? 'stamp' : 'deco'}]`)?.scrollIntoView({ block: 'start' }); } },
        h('span', {}, c.text), h('span', { class: `chip ${c.ok ? 'ok' : 'warn'}`, style: 'height:18px' }, c.ok ? '✓' : '!'))),
      h('div', { class: 't-small', style: 'padding:4px 10px 6px' }, tr('Qatorni bosish — tegishli sozlamani ochadi.'))]);
  }

  /* ---------- 10.12: «Albom tarkibi» — varaqlarni qoʻshish va olib tashlash (katalog varaqlari; oʻzi qoʻshilgan varaqlar tegilmaydi) ---------- */
  function pickAgain(): void {
    const id = sheets[cur]?.id;
    openAlbumPick({ title: doc.name, items: albumCatalog(doc, host), cur: sheets, name: it => nameOf(doc, norm(it.doc.opts), plans, houses),
      fill: fillOf(host, () => { svcData = undefined; gradeData = undefined; memo.clear(); render(); }), refresh: () => albumCatalog(doc, host),
      onDone: r => { sheets = r.sheets; cur = Math.max(0, sheets.findIndex(s => s.id === id)); memo.clear(); persist(); render(); toast(tf('Albom tarkibi oʻzgardi: +${a} · −${d}', { a: r.added, d: r.removed })); } });
  }

  /* ---------- chap: varaqlar toʻplami (V2) ---------- */
  function renderList(): void {
    const res = (i: number): SheetResult | null => (i === cur ? last : peek(i));
    // 07.12 (S6): «!» ustida sabab koʻrinadi (avval faqat «Eslatma bor»)
    const warns = (i: number): string[] => { const r = res(i); return r ? sheetChecks(r, norm(sheets[i].opts), tr).filter(c => !c.ok && c.id !== 'stamp' && c.id !== 'scale').map(c => c.text) : []; };
    list.replaceChildren(
      h('div', { class: 'sh-lh' }, h('b', {}, tr('Varaqlar toʻplami')), h('span', { class: 't-small' }, tf('${n} varaq · bitta PDF albom', { n: sheets.length }))),
      h('div', { class: 'sh-items', role: 'listbox', 'aria-label': tr('Varaqlar') }, ...sheets.map((s, i) => {
        const o = norm(s.opts), num = o.stamp?.num || `MR-${String(i + 1).padStart(2, '0')}`;
        return h('div', { class: 'sh-item', role: 'option', 'aria-selected': i === cur, 'data-sheet': i, onclick: () => { cur = i; render(); } },
          h('span', { class: 'mono t-small' }, num), h('b', {}, sheetName(i)), h('span', { class: 't-small' }, `${o.scale ? `1:${o.scale.toLocaleString('ru-RU')}` : (() => { const r = res(i); return r ? `1:${r.scale.toLocaleString('ru-RU')}` : tr('Avto'); })()} · ${o.paper === 'fit' ? tr('Moslash') : o.paper}`),
          (() => { const w = warns(i); return w.length ? h('span', { class: 'chip warn', title: `${tr('Eslatma bor')}: ${w.join('; ')}`, 'aria-label': `${tr('Eslatma bor')}: ${w.join('; ')}` }, '!') : ''; })(),
          h('span', { class: 'sh-acts' },
            h('button', { class: 'btn icon-btn btn-sm btn-ghost', 'aria-label': tr('Yuqoriga'), disabled: !i, onclick: (e: Event) => { e.stopPropagation(); [sheets[i - 1], sheets[i]] = [sheets[i], sheets[i - 1]]; if (cur === i) cur--; else if (cur === i - 1) cur++; persist(); render(); } }, svgIcon('<path d="M6 15l6-6 6 6"/>')),
            h('button', { class: 'btn icon-btn btn-sm btn-ghost', 'aria-label': tr('Pastga'), disabled: i === sheets.length - 1, onclick: (e: Event) => { e.stopPropagation(); [sheets[i + 1], sheets[i]] = [sheets[i], sheets[i + 1]]; if (cur === i) cur++; else if (cur === i + 1) cur--; persist(); render(); } }, svgIcon('<path d="M6 9l6 6 6-6"/>')),
            h('button', { class: 'btn icon-btn btn-sm btn-ghost', 'aria-label': tr('Nusxa'), onclick: (e: Event) => { e.stopPropagation(); sheets.splice(i + 1, 0, { id: uid('sh_'), opts: JSON.parse(JSON.stringify(s.opts)) }); cur = i + 1; persist(); render(); } }, svgIcon('<path d="M8 8h11v11H8zM5 15V5h10"/>')),
            h('button', { class: 'btn icon-btn btn-sm btn-ghost', 'aria-label': tr('Oʻchirish'), disabled: sheets.length < 2, onclick: (e: Event) => { e.stopPropagation(); sheets.splice(i, 1); cur = Math.min(cur, sheets.length - 1); persist(); render(); } }, svgIcon(IC.trash))));
      })),
      h('button', { class: 'btn btn-sm btn-block', id: 'shPick', title: tr('Albom tarkibi'), onclick: pickAgain }, ...icl('<path d="M4 6h10M4 12h10M4 18h6M17 15l2 2 3-4"/>', tr('Albom tarkibi'))),
      h('button', { class: 'btn btn-sm btn-block', id: 'shAdd', onclick: () => { sheets.push({ id: uid('sh_'), opts: { ...O(), stamp: { ...(O().stamp ?? {}), num: '', sheet: '' } } as unknown as Record<string, unknown> }); cur = sheets.length - 1; persist(); render(); } }, ...icl(IC.plus, tr('Varaq qoʻshish'))),
      h('span', { class: 't-small' }, tr('Har varaq oʻz namunasi, masshtabi va formatini saqlaydi.')),
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn btn-primary btn-block', id: 'shAlbum', onclick: () => { void pdfAll(); } }, ...icl('<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h4"/>', tr('Albom — PDF'))));
  }


  /* ---------- c77: aksonometriya muharriri («Qatlamlar va ranglar», sukut — yopiq) ---------- */
  const edOf = (o: SheetOpts): AxoEdit => structuredClone(normAxoEdit(o.axo?.edit) ?? {});
  const setEd = (f: (e: AxoEdit) => void) => { const o = O(), e = edOf(o); f(e); set({ axo: { ...(o.axo ?? {}), edit: normAxoEdit(e) } }); };
  const bldName = (i: number) => { const b = doc.buildings[i]; return `№ ${i + 1} · ${tr(useDef(b.use).name)} · ${tf('${n} qavat', { n: (b.z0 ?? 0) + b.floors })}`; };
  function axoSection(o: SheetOpts, flat: true): (Node | string)[];
  function axoSection(o: SheetOpts, flat?: false): HTMLElement;
  function axoSection(o: SheetOpts, flat = false): HTMLElement | (Node | string)[] {
    const e = edOf(o), hid = new Set(e.hide ?? []), n = axoEditCount(e);
    const layerRow = (L: (typeof AXO_LAYERS)[number]) => {
      const id = L.id, isO = open === `A:${id}`, c = e.col?.[id] ?? null, tree = id === 'daraxt';
      const chip = tree && !c ? (e.trees === 'xira' ? tr('xira') : tr('shablon')) : c ?? tr('andoza');
      const put = (v: string) => setEd(x => { x.col = { ...(x.col ?? {}), [id]: v }; if (tree) delete x.trees; });
      return h('div', { class: 'sh-lay', 'data-axrow': id },
        h('div', { class: 'li' },
          check(h('span', { class: 'k' }, tr(L.name)), { checked: !hid.has(id), 'data-axl': id, onchange: v => setEd(x => { const s2 = new Set(x.hide ?? []); if (v) s2.delete(id); else s2.add(id); x.hide = [...s2]; }) }),
          h('button', { class: 'ax-chip', type: 'button', 'data-axc': id, 'data-v': c ?? '', 'aria-expanded': isO, title: `${tr('Rang')}: ${chip}`, 'aria-label': `${tr(L.name)} — ${tr('Rang')}: ${chip}`, onclick: () => { open = isO ? 'axo' : `A:${id}`; renderSide(); } },
            h('i', { class: c ? '' : 'auto', style: c ? `background:${c}` : '' }), svgIcon(isO ? '<path d="M6 15l6-6 6 6"/>' : '<path d="M6 9l6 6 6-6"/>'))),
        isO ? h('div', { class: 'sh-layin' },
          tree ? h('div', { class: 'seg sm', id: 'shAxTree', role: 'group', 'aria-label': tr('Daraxtlar') }, ...([['shablon', 'Shablon'], ['xira', 'Xira'], ['rang', 'Rang']] as const).map(([k, t]) =>
            h('button', { type: 'button', 'data-axtree': k, 'aria-pressed': (c ? 'rang' : e.trees === 'xira' ? 'xira' : 'shablon') === k, onclick: () => setEd(x => {
              if (x.col) delete x.col.daraxt; delete x.trees;
              if (k === 'xira') x.trees = 'xira'; if (k === 'rang') x.col = { ...(x.col ?? {}), daraxt: L.sw[3] }; }) }, tr(t)))) : '',
          swRow({ id: `shAxSw-${id}`, attr: 'axsw', hexId: `shAxHex-${id}`, title: tr(L.name), sw: L.sw, cur: c, put }),
          h('div', { class: 'row', style: 'gap:6px;align-items:center' },
            h('span', { class: 't-small', style: 'flex:1' }, c ? h('code', {}, c) : tr(tree ? 'Shablonning yorqin ranglari (varaq uchun)' : 'Namuna va grafika shabloni rangi')),
            h('button', { class: 'btn btn-sm btn-ghost', type: 'button', 'data-axreset': id, disabled: !c && !(tree && e.trees), onclick: () => setEd(x => { if (x.col) delete x.col[id]; if (tree) delete x.trees; }) }, tr('Andoza')))) : '');
    };
    // alohida bino: rasmda bosib yoki roʻyxatdan
    const bi = axSel ? doc.buildings.findIndex(b => b.id === axSel) : -1, B = bi >= 0 ? e.bld?.[axSel!] ?? {} : null;
    const setB = (f: (b: NonNullable<AxoEdit['bld']>[string]) => void) => setEd(x => { const bb = { ...(x.bld?.[axSel!] ?? {}) }; f(bb); x.bld = { ...(x.bld ?? {}), [axSel!]: bb }; });
    const txt = h('input', { class: 'input', type: 'text', id: 'shAxBldTxt', maxlength: 60, value: B?.text ?? '', placeholder: bi >= 0 ? tr(useDef(doc.buildings[bi].use).name) : '', 'aria-label': tr('Tom yozuvi') }) as HTMLInputElement;
    txt.onchange = () => setB(b => { b.text = txt.value.trim() || undefined; });
    const nB = Object.keys(e.bld ?? {}).length;
    const body = (): (Node | string)[] => [
      h('div', { class: 'glabel', 'data-akg': 'qatlam' }, h('span', {}, tr('Qatlamlar'))),
      h('div', { class: 'group flat', id: 'shAxLayers' }, ...AXO_LAYERS.filter(L => axLayers.has(L.id)).map(layerRow)),
      h('div', { class: 'glabel', 'data-akg': 'bino' }, h('span', {}, tr('Binolar materiali'))),
      h('div', { class: 'tiles c3 ax-mats', id: 'shAxMat', role: 'group', 'aria-label': tr('Binolar materiali') },
        h('button', { class: 'tile', type: 'button', 'data-axmat': '', 'aria-pressed': !e.mat, onclick: () => setEd(x => { delete x.mat; }) }, h('b', {}, tr('Namuna'))),
        ...AXO_MATS.map(m => h('button', { class: 'tile', type: 'button', 'data-axmat': m.id, 'aria-pressed': e.mat === m.id, onclick: () => setEd(x => { x.mat = m.id; }) }, h('i', { class: 'ax-mat', style: `background:#${m.color.toString(16).padStart(6, '0')}${m.opacity < 1 ? ';opacity:.7' : ''}` }), h('b', {}, tr(m.name))))),
      h('div', { class: 'glabel' }, h('span', {}, tr('Alohida bino')), nB ? h('span', {}, `${nB}`) : ''),
      dropdown({ id: 'shAxBld', 'aria-label': tr('Alohida bino'), onchange: v => { axSel = v || null; renderSide(); drawSel(); } },
        [{ value: '', label: tr('— rasmda bosing yoki tanlang —'), selected: !axSel }, ...doc.buildings.map((b, i) => ({ value: b.id, label: bldName(i), selected: b.id === axSel, sub: e.bld?.[b.id] ? tr('oʻzgartirilgan') : undefined })).filter((_, i) => doc.buildings[i].floors > 0)]),
      ...(B ? [
        swRow({ id: 'shAxBldSw', attr: 'axbc', hexId: 'shAxBldHex', title: tr('Fasad rangi'), sw: AXO_LAYERS[0].sw, cur: B.col ?? null, put: v => setB(b => { b.col = v; }) }),
        h('div', { class: 'tiles c3 ax-mats', id: 'shAxBldMat', role: 'group', 'aria-label': tr('Material') },
          h('button', { class: 'tile', type: 'button', 'data-axbm': '', 'aria-pressed': !B.mat, onclick: () => setB(b => { delete b.mat; }) }, h('b', {}, tr('Umumiy'))),
          ...AXO_MATS.map(m => h('button', { class: 'tile', type: 'button', 'data-axbm': m.id, 'aria-pressed': B.mat === m.id, onclick: () => setB(b => { b.mat = m.id as AxoMatId; }) }, h('i', { class: 'ax-mat', style: `background:#${m.color.toString(16).padStart(6, '0')}${m.opacity < 1 ? ';opacity:.7' : ''}` }), h('b', {}, tr(m.name))))),
        h('div', { class: 'field' }, h('label', { for: 'shAxBldTxt' }, tr('Tom yozuvi'), h('span', { class: 'sub' }, ` · ${tr('nom oʻrniga')}`)), txt),
        h('button', { class: 'btn btn-sm btn-block', id: 'shAxBldClr', type: 'button', disabled: !Object.keys(B).length, onclick: () => setEd(x => { if (x.bld) delete x.bld[axSel!]; }) }, tr('Tozalash'))] :
        [h('span', { class: 't-small' }, tr('Rasmda binoni bosing — fasad rangi, materiali va tom yozuvi shu binoga beriladi.'))]),
      h('div', { class: 'glabel', 'data-akg': 'yozuv' }, h('span', {}, tr('Tom yozuvlari'))),
      ...([['floors', 'Qavatlar soni', 'shAxRFl'], ['num', 'Bino raqami', 'shAxRNum'], ['name', 'Bino nomi', 'shAxRName']] as const).map(([k, t, id]) =>
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr(t)), sw({ id, label: tr(t), on: e.roof?.[k] === true, onchange: v => setEd(x => { x.roof = { ...(x.roof ?? {}), [k]: v }; }) }))),
      h('button', { class: 'btn btn-sm btn-block', id: 'shAxAll', type: 'button', 'data-akg': 'qatlam', onclick: () => { const r = copyAxoEdit(sheets, edOf(O())); sheets = r.sheets; persist(); render(); toast(tf('Sozlama ${n} ta akso varaqqa qoʻllandi', { n: r.n })); } }, tr('Barcha varaqlarga qoʻllash')),
      h('span', { class: 't-small' }, tr('Faqat koʻrinish — hisob-kitob oʻzgarmaydi. «Andoza» — namuna va grafika shabloni rangi. Funksiya, qavatlilik, kontekst va demontaj namunalarida bino rangi faqat aniq tanlanganda almashadi (material — faqat yuzasi). «Barcha varaqlarga» — butun muharrir sozlamasi (alohida binolar bilan) loyihaning barcha akso varaqlariga koʻchiriladi; namuna va kamera har varaqda oʻziniki.'))];
    if (flat) return body();
    return h('div', { class: 'group sh-frows', 'data-sec': 'axo' }, frow('axo', tr('Qatlamlar va ranglar'), n ? tf('${n} oʻzgarish', { n }) : tr('andoza'), body));
  }
  /** Tanlangan bino — koʻrinishda koʻk kontur (faqat ekranda; varaq SVG/PDF ga tushmaydi) */
  function drawSel(): void {
    view.querySelector('[data-axsel]')?.remove();
    const o = O(); if (o.mode !== 'akso' || !axSel) return;
    const img = view.querySelector('image[data-axo-img]') as SVGImageElement | null, p = axoCache.get(axoKey(o))?.picks.find(q => q.id === axSel); if (!img || !p) return;
    const ix = +img.getAttribute('x')!, iy = +img.getAttribute('y')!, iw = +img.getAttribute('width')!, ih = +img.getAttribute('height')!;
    const pt = (a: number[], i: number) => `${(ix + a[i] * iw).toFixed(2)},${(iy + a[i + 1] * ih).toFixed(2)}`;
    const ring = (a: number[]) => `M${a.filter((_, i) => i % 2 === 0).map((_, k) => pt(a, k * 2)).join('L')}Z`;
    let d = ring(p.top); const n = p.top.length / 2;
    for (let i = 0; i < n; i++) { const k = (i + 1) % n; d += `M${pt(p.bot, i * 2)}L${pt(p.bot, k * 2)}L${pt(p.top, k * 2)}L${pt(p.top, i * 2)}Z`; }
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    g.setAttribute('d', d); g.setAttribute('data-axsel', '1'); g.setAttribute('fill', '#2a6fb0'); g.setAttribute('fill-opacity', '.16'); g.setAttribute('stroke', '#2a6fb0'); g.setAttribute('stroke-width', '.35'); g.setAttribute('stroke-linejoin', 'round'); g.setAttribute('pointer-events', 'none');
    img.parentNode!.insertBefore(g, img.nextSibling);
  }
  // rasmda binoni bosib tanlash (muharrir ochiq boʻlganda; «Qoʻl» rejimida — yoʻq)
  view.addEventListener('click', ev => {
    const o = O(); if (hand || o.mode !== 'akso' || !(open === 'axo' || open?.startsWith('A:'))) return;
    const img = view.querySelector('image[data-axo-img]') as SVGImageElement | null; if (!img) return;
    const r = img.getBoundingClientRect(); if (!r.width || !r.height) return;
    const id = hitPick(axoCache.get(axoKey(o))?.picks ?? [], (ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height);
    axSel = id; renderSide(); drawSel();
  });

  /* ---------- oʻng: tanlangan varaq sozlamasi (V1) ---------- */
  const frow = (id: string, title: string, val: string, body: () => (Node | string)[]) => {
    const isOpen = open === id || (id === 'lay' && !!open?.startsWith('L:')) || (id === 'axo' && !!open?.startsWith('A:'));
    return h('div', { class: 'sh-sec', 'data-sec': id },
      h('button', { class: 'li frow', 'aria-expanded': isOpen, 'data-frow': id, onclick: () => { open = isOpen ? null : id; renderSide(); } }, h('span', { class: 'k' }, title), h('span', { class: 'v t-small' }, val), svgIcon(isOpen ? '<path d="M6 15l6-6 6 6"/>' : '<path d="M6 9l6 6 6-6"/>')),
      isOpen ? h('div', { class: 'frowin' }, ...body()) : '');
  };
  /** 17.12 (egasi: «bitta narsani bossam yana tepaga chiqib qolyapti»): oʻng panel qayta chizilganda aylantirish joyi saqlanadi
   *  (avval faqat render() saqlardi; ochish/yopish, rang tanlash, bino tanlash — renderSide() — panelni tepaga qaytarardi) */
  function renderSide(): void { const keep = side.querySelector('.sh-scroll')?.scrollTop ?? 0; renderSide0(); const sc = side.querySelector('.sh-scroll'); if (sc) sc.scrollTop = keep; }
  function renderSide0(): void {
    const o = O(), S = { ...SHEET_DEFAULT.show, ...o.show }, rec = recommendScale(ha, o.kind);
    view.classList.toggle('axpick', o.mode === 'akso' && (open === 'axo' || !!open?.startsWith('A:')));
    const decos: [keyof SheetOpts['show'], string][] = [['title', 'Sarlavha'], ['scaleBar', 'Masshtab chizgʻichi'], ['north', 'Shimol'], ['legend', 'Shartli belgilar'], ['frame', 'Ramka'], ['grid', 'Koordinata toʻri'], ['stamp', 'Shtamp'], ['plotTable', 'Yer uchastkalari jadvali'], ['situation', 'Vaziyat sxemasi'], ['band', 'Pastki lenta (oʻng ustun oʻrniga)'], ['normRefs', 'Meʼyor havolalari']];
    const nDeco = decos.filter(([k]) => S[k]).length;
    const nLay = SHEET_LAYERS.filter(l => layerOf(o, l.id).on).length;
    const tile = (attrs: Record<string, unknown>, t: string, sub: string) => h('button', { class: 'tile', title: sub || null, ...attrs }, h('b', {}, t), sub ? h('span', { class: 'sub' }, sub) : '');
    const custom = h('input', { class: 'input', type: 'number', min: 50, max: 100000, step: 50, id: 'gxScaleN', placeholder: '1:—', 'aria-label': tr('Ixtiyoriy masshtab'), value: o.scale && !SCALES.includes(o.scale) ? o.scale : '' }) as HTMLInputElement;
    custom.onchange = () => { const v = Math.round(Number(custom.value)); if (v >= 50) set({ scale: v }); };
    const layerRow = (id: SheetLayerId) => {
      const L = layerOf(o, id), meta = SHEET_LAYERS.find(l => l.id === id)!, isO = open === `L:${id}`;
      const upd = (p: Partial<typeof L>) => set({ layers: { ...(o.layers ?? {}), [id]: { ...(o.layers?.[id] ?? {}), ...p } } });
      return h('div', { class: 'sh-lay' },
        h('div', { class: 'li' }, check(h('span', { class: 'k' }, tr(meta.name), meta.note ? h('span', { class: 'sub' }, tr(meta.note)) : ''), { checked: L.on, 'data-layer': id, onchange: v => upd({ on: v }) }),
          h('button', { class: 'btn icon-btn btn-sm btn-ghost', 'aria-label': tr('Uslub'), 'aria-expanded': isO, onclick: () => { open = isO ? 'lay' : `L:${id}`; renderSide(); } }, svgIcon(isO ? '<path d="M6 15l6-6 6 6"/>' : '<path d="M6 9l6 6 6-6"/>'))),
        isO ? h('div', { class: 'sh-layin' },
          h('div', { class: 'field' }, h('label', {}, tr('Toʻldirish')), h('div', { class: 'seg sm' }, ...([['use', 'Funksiya'], ['one', 'Bir rang'], ['none', 'Yoʻq']] as const).map(([k, t]) => h('button', { 'aria-pressed': L.fill === k, onclick: () => upd({ fill: k }) }, tr(t))))),
          h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Ochroq')), sw({ label: tr('Ochroq'), on: L.light, onchange: v => upd({ light: v }) })),
          h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Kontur')), sw({ label: tr('Kontur'), on: L.outline, onchange: v => upd({ outline: v }) })),
          h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Chiziq'), h('span', { class: 'sub' }, 'mm')), stepper({ label: tr('Chiziq qalinligi'), min: 0.05, max: 2, step: 0.05, value: L.mm, unit: 'mm', onchange: v => upd({ mm: v }) }))) : '');
    };
    const styleName = h('input', { class: 'input', type: 'text', id: 'shStyleName', placeholder: tr('Uslub nomi'), 'aria-label': tr('Uslub nomi') }) as HTMLInputElement;
    side.replaceChildren(
      h('div', { class: 'sh-head' },
        h('div', { class: 'sp-step' }, h('span', {}, `${tr('Varaq')} ${cur + 1} / ${sheets.length}`), h('span', { class: 'sp-prog' }, h('i', { style: `width:${Math.round((cur + 1) / sheets.length * 100)}%` }))),
        h('h2', { class: 't-title' }, tr('Varaqlar')),
        h('p', { class: 't-small' }, tr('Masshtabli chizma: namunani tanlang, varaqni sozlang, yuklab oling yoki Chizmadonga yuboring.'))),
      h('div', { class: 'sh-scroll' },
        h('div', { class: 'seg seg-wrap', id: 'shMode', role: 'tablist', 'data-akg': 'tur' }, ...([['reja', 'Reja'], ['qavat', 'Qavatlar'], ...(plans.length || o.mode === 'shaxmatka' ? [['shaxmatka', 'Shaxmatka'] as const] : []), ...(houses.length || o.mode === 'uy' ? [['uy', 'Uylar'] as const] : []), ['akso', 'Akso'], ...(multiStage(doc) || o.mode === 'fazalar' ? [['fazalar', 'Navbatlar'] as const] : []), ...((hasCost(doc) && tiaOn(doc)) || o.mode === 'tia' ? [['tia', 'TIK'] as const] : []), ...((hasCost(doc) && !tiaOn(doc)) || o.mode === 'smeta' ? [['smeta', 'Smeta'] as const] : []), ...((hasCost(doc) && !tiaOn(doc)) || o.mode === 'moliya' ? [['moliya', 'Moliya'] as const] : []), ...((hasCost(doc) && !tiaOn(doc)) || o.mode === 'sezgirlik' ? [['sezgirlik', 'Sezgirlik'] as const] : []), ...(hasCost(doc) || o.mode === 'swot' ? [['swot', 'SWOT'] as const] : []), ...(doc.cuts?.length || o.mode === 'kesim' ? [['kesim', 'Kesim'] as const] : []), ...(doc.sections?.length || o.mode === 'siluet' ? [['siluet', 'Fasad'] as const] : [])] as const).map(([k, t]) => h('button', { role: 'tab', 'data-mode': k, 'aria-pressed': (o.mode ?? 'reja') === k, onclick: () => { const g = k === 'akso' && o.axo?.az == null && !o.axo?.view ? sceneAxo(host) : null; set(g ? { mode: k, axo: { ...(o.axo ?? {}), ...g } } : { mode: k }); } }, tr(t)))),
        ...(o.mode === 'qavat' ? [
          h('div', { class: 'glabel' }, h('span', {}, tr('Namuna'))),
          h('div', { class: 'tiles c2' }, ...([['rang', 'Xonadonlar rangda', 'turi boʻyicha'], ['bir', 'Bir rang', 'oq-qora']] as const).map(([k, t, n]) => tile({ 'data-plook': k, 'aria-pressed': (o.plan?.look ?? 'rang') === k, onclick: () => set({ plan: { ...(o.plan ?? {}), look: k } }) }, tr(t), tr(n)))),
          plans.length ? h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Bino'), h('span', { class: 'sub' }, `1–${plans.length}`)), stepper({ id: 'shBld', label: tr('Bino'), min: 1, max: plans.length, step: 1, value: Math.min(plans.length, o.plan?.floor ?? 1), onchange: v => set({ plan: { ...(o.plan ?? {}), floor: v, grp: undefined } }) })) : h('div', { class: 'note' }, tr('Turar joy seksiyalari yoʻq')),
          ...(plans.length ? (() => { const pl = plans[Math.max(0, Math.min(plans.length - 1, (o.plan?.floor ?? 1) - 1))], gs = floorGroups(pl), cur0 = sheetGroup(pl, o.plan?.grp).gi;
            return [h('div', { class: 'glabel' }, h('span', {}, tr('Qavat'))),
              h('div', { class: 'seg sm wrap', id: 'shGrp', role: 'group', 'aria-label': tr('Qavat') }, ...gs.map((g, i) => h('button', { 'data-grp': i, 'aria-pressed': i === cur0, onclick: () => set({ plan: { ...(o.plan ?? {}), grp: i } }) }, tr(groupName(g))))),
              h('button', { class: 'btn btn-block', id: 'shAllFl', title: tr('Har bino va har qavat (guruh) uchun alohida varaq — bitta PDF albomga'), onclick: () => {
                const add: SheetDoc[] = []; plans.forEach((p2, bi) => floorGroups(p2).forEach((_, gi) => { if (bi === Math.max(0, (o.plan?.floor ?? 1) - 1) && gi === cur0) return; add.push({ id: uid('sh_'), opts: { ...o, plan: { ...(o.plan ?? {}), floor: bi + 1, grp: gi }, stamp: { ...(o.stamp ?? {}), num: '', sheet: '' } } as unknown as Record<string, unknown> }); }));
                sheets.splice(cur + 1, 0, ...add); persist(); render(); toast(tf('${n} ta varaq qoʻshildi', { n: add.length })); } }, tr('Barcha binolar va qavatlar — varaqlar'))]; })() : []),
          h('span', { class: 't-small' }, tr('Varaqda: qavat rejasi nomi va masshtabi bilan (kvartiralar raqamli), vaziyat sxemasi (uchastka, blok, seksiya), oʻng ustunda kvartiralar eksplikatsiyasi. Tahrir — Qavat rejalari oynasida (9-qadam).'))] : []),
        ...(o.mode === 'shaxmatka' ? (() => {
          // 13.11: shaxmatka — bino (qavat × seksiya) yoki butun loyiha; katak uslubi (kanvas S-00: A, B, C)
          const S = o.shx ?? {}, setS = (p: Partial<NonNullable<SheetOpts['shx']>>) => set({ shx: { ...S, ...p } }), sc = S.scope ?? 'bino';
          return [h('div', { class: 'glabel' }, h('span', {}, tr('Shaxmatka'))),
            h('div', { class: 'seg sm', id: 'shShxMode', role: 'group', 'aria-label': tr('Rang') }, ...([[false, 'Kvartira turi'], [true, 'Insolyatsiya']] as const).map(([k, t]) => h('button', { 'data-shxins': String(k), 'aria-pressed': (S.insol === true) === k, onclick: () => setS({ insol: k }) }, tr(t)))),
            ...(S.insol && !aptIns() ? [h('div', { class: 'note' }, tr('Derazalar insolyatsiyasi hali hisoblanmagan (22 mart, SanQvaN 0102-25).')),
              ...(host.runAptInsol ? [h('button', { class: 'btn btn-block', id: 'shShxRun', onclick: async (e: Event) => { const b = e.currentTarget as HTMLButtonElement; b.disabled = true; b.replaceChildren(kutYoz(tr('Hisoblanmoqda…'))); aptInsAt = (await host.runAptInsol!()) ?? null; memo.clear(); render(); } }, tr('Derazalar insolyatsiyasi'))] : [])] : []),
            h('div', { class: 'seg sm', id: 'shShxScope', role: 'group', 'aria-label': tr('Shaxmatka') }, ...([['bino', 'Bitta bino'], ['loyiha', 'Butun loyiha']] as const).map(([k, t]) => h('button', { 'data-scope': k, 'aria-pressed': sc === k, onclick: () => setS({ scope: k }) }, tr(t)))),
            ...(sc === 'bino' && plans.length ? [h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Bino'), h('span', { class: 'sub' }, `1–${plans.length}`)), stepper({ id: 'shShxBld', label: tr('Bino'), min: 1, max: plans.length, step: 1, value: Math.min(plans.length, (S.bi ?? 0) + 1), onchange: v => setS({ bi: v - 1 }) }))] : []),
            ...(sc === 'bino' && !S.insol ? [h('div', { class: 'glabel' }, h('span', {}, tr('Katak'))),
              h('div', { class: 'tiles c3', id: 'shShxCell' }, ...([['toliq', 'Toʻliq', 'raqam, xonalar, maydon'], ['ixcham', 'Ixcham', 'faqat raqam'], ['maydon', 'Maydon', 'rang — maydon boʻyicha']] as const).map(([k, t, n]) => tile({ 'data-cell': k, 'aria-pressed': (S.cell ?? 'toliq') === k, onclick: () => setS({ cell: k }) }, tr(t), tr(n))))] : []),
            plans.length ? '' : h('div', { class: 'note' }, tr('Turar joy seksiyalari yoʻq')),
            h('span', { class: 't-small' }, tr(sc === 'bino' ? 'Qavatlar (pastdan) × seksiyalar; kvartiralar seksiya → qavat → chapdan oʻngga raqamlanadi. Oʻng ustunda tarkib jadvali, keng varaqda — tipik qavat rejasi.' : 'Har bino — kichik toʻr (qavatlar × kvartiralar); oʻng ustunda loyiha tarkibi va miks: maqsad va amalda.'))];
        })() : []),
        ...(o.mode === 'uy' ? (() => {
          // 02.11: past qavatli uy rejalari — tur (oʻlchami, qavati) va qavat
          const ti = Math.max(0, Math.min(houses.length - 1, (o.plan?.floor ?? 1) - 1)), T = houses[ti];
          return [h('div', { class: 'glabel' }, h('span', {}, tr('Uy turi')), h('span', {}, `${houses.length}`)),
            h('div', { class: 'seg sm wrap', id: 'shHouse', role: 'group', 'aria-label': tr('Uy turi') }, ...houses.map((t, i) => { const [, w, d] = t.key.split('|'); return h('button', { 'data-house': i + 1, 'aria-pressed': i === ti, onclick: () => set({ plan: { ...(o.plan ?? {}), floor: i + 1, grp: 1 } }) }, `${tr(t.name)} ${w}×${d} · ${t.n}`); })),
            ...(T && T.floors > 1 ? [h('div', { class: 'seg sm', id: 'shHouseFl', role: 'group', 'aria-label': tr('Qavat') }, ...Array.from({ length: T.floors }, (_, i) => h('button', { 'data-hfl': i + 1, 'aria-pressed': (o.plan?.grp ?? 1) === i + 1, onclick: () => set({ plan: { ...(o.plan ?? {}), grp: i + 1 } }) }, tf('${n}-qavat', { n: i + 1 }))))] : []),
            h('span', { class: 't-small' }, tr('Uy rejasi — Hajmlar qadamidagi «Uy rejalari» bilan bir xil (tahrir oʻsha yerda).'))];
        })() : []),
        ...(o.mode === 'kesim' ? [
          h('div', { class: 'glabel' }, h('span', {}, tr('Kesim chizigʻi'))),
          (doc.cuts ?? []).length ? h('div', { class: 'tiles c2' }, ...(doc.cuts ?? []).map((c, i) => tile({ 'data-cut': c.id, 'aria-pressed': (o.cut ?? doc.cuts![0].id) === c.id || (!doc.cuts!.some(x => x.id === o.cut) && i === 0), onclick: () => set({ cut: c.id }) }, `${c.label}–${c.label}`, `${tr('Koʻcha')} ${doc.streets.findIndex(x => x.id === c.street) + 1}`)))
            : h('p', { class: 't-small' }, tr('Kesim chizigʻi yoʻq: Koʻchalar → koʻchani tanlang → «Kesim chizigʻini qoʻyish»'))] : []),
        ...(o.mode === 'siluet' ? [
          h('div', { class: 'glabel' }, h('span', {}, tr('Kesim va fasad'))),
          (doc.sections ?? []).length ? h('div', { class: 'tiles c2' }, ...(doc.sections ?? []).map((c, i) => tile({ 'data-sec': c.id, 'aria-pressed': (o.sec ?? doc.sections![0].id) === c.id || (o.sec !== '*' && !doc.sections!.some(x => x.id === o.sec) && i === 0), onclick: () => set({ sec: c.id }) }, `${c.label}–${c.label}`, `${tr('chuqurlik')} ${c.depth} m`)),
            ...((doc.sections ?? []).length > 1 ? [tile({ 'data-sec': '*', 'aria-pressed': o.sec === '*', onclick: () => set({ sec: '*' }) }, tr('Hammasi bir varaqda'), tr('bir xil masshtabda, ustma-ust'))] : []))
            : h('p', { class: 't-small' }, tr('Kesim chizigʻi yoʻq: Hajmlar → «Kesim va fasad» → «Chiziq chizish»')),
          h('div', { class: 'glabel' }, h('span', {}, tr('Uslub')), h('span', {}, `${SIL_STYLES.length}`)),
          h('div', { class: 'tiles c2', id: 'shSilStyle', role: 'radiogroup', 'aria-label': tr('Uslub') }, ...SIL_STYLES.map(x => tile({ 'data-silstyle': x.id, role: 'radio', 'aria-pressed': (o.silStyle ?? 'kesim') === x.id, onclick: () => set({ silStyle: x.id }) }, tr(x.name), tr(x.sub)))),
          h('div', { class: 'glabel' }, h('span', {}, tr('Relyef: vertikal boʻrttirish'))),
          h('div', { class: 'seg sm', id: 'shSilVex', role: 'group', 'aria-label': tr('Relyef: vertikal boʻrttirish') }, ...([1, 2, 5, 10] as const).map(v => h('button', { 'data-vex': v, 'aria-pressed': (o.silVex ?? 1) === v, onclick: () => set({ silVex: v }) }, v === 1 ? tr('Yoʻq') : `×${v}`))),
          h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Tahlil qatlami'), h('span', { class: 'sub' }, tr('quyosh va qishki soya, shamol, yer usti suvi — sxematik'))), sw({ id: 'shSilTahlil', label: tr('Tahlil qatlami'), on: o.silTahlil === true, onchange: v => set({ silTahlil: v }) }))] : []),
        ...(o.mode === 'akso' ? [
          h('div', { class: 'glabel', 'data-akg': 'namuna' }, h('span', {}, tr('Namuna'))),
          h('div', { class: 'tiles c2' }, ...([['oq', 'Oq maket'], ['funksiya', 'Funksiya ranglari'], ['fasad', 'Fasadlar'], ['figura', 'Figura-fon'], ['qoralama', 'Qoralama'], ['qavatlilik', 'Qavatlilik'], ['kontekst', 'Loyiha va kontekst'], ['demontaj', 'Saqlanadi va buziladi']] as const).map(([k, t]) => tile({ 'data-alook': k, 'aria-pressed': (o.axo?.look ?? 'oq') === k, onclick: () => set({ axo: { ...(o.axo ?? {}), look: k } }) }, tr(t), ''))),
          ...axoAngleUi(o),
          h('div', { class: 'li', 'data-akg': 'namuna' }, h('span', { class: 'k' }, tr('Fasad derazalari'), h('span', { class: 'sub' }, tr('7-qadamdan'))), sw({ label: tr('Fasad derazalari'), on: o.axo?.shadow !== false, onchange: v => set({ axo: { ...(o.axo ?? {}), shadow: v } }) })),
          h('div', { class: 'li', 'data-akg': 'yozuv' }, h('span', { class: 'k' }, tr('Yozuvlar'), h('span', { class: 'sub' }, tr('daha nomi va maydoni, UMN, koʻcha nomlari'))), sw({ id: 'shAxoLab', label: tr('Yozuvlar'), on: o.axo?.labels === true, onchange: v => set({ axo: { ...(o.axo ?? {}), labels: v } }) })),
                    ...(aksoNew() ? axoSection(o, true) : [axoSection(o)])] : []),
        ...((o.mode ?? 'reja') === 'reja' ? [
        h('div', { class: 'glabel' }, h('span', {}, tr('Namuna')), h('span', {}, `${SHEET_KINDS.length} + ${tr('uslublar')}`)),
        h('div', { class: 'tiles c2 gx-kinds', role: 'radiogroup', 'aria-label': tr('Varaq turi') },
          ...SHEET_KINDS.map(k => tile({ 'data-kind': k.id, 'aria-pressed': o.kind === k.id && !open?.startsWith('style:'), title: tr(k.note), onclick: () => set({ kind: k.id, ...(k.id === 'vaziyat' && !o.scale ? { scale: 10000 } : {}) }) }, tr(k.name), tr(k.note))),
          ...styles.map(st => tile({ 'data-style-id': st.id, title: tr('Mening uslubim'), onclick: () => set({ ...norm(st.opts as Record<string, unknown>), title: o.title, stamp: o.stamp, center: o.center, rot: o.rot }) }, st.name, tr('Mening uslubim')))),
          // 02.11: «Xizmat radiusi» — xizmat turi (9-qadam tahlili)
          ...(o.kind === 'daraxt' ? [h('div', { class: 'glabel' }, h('span', {}, tr('Daraxtlar inventarizatsiyasi')), h('span', {}, factTrees(doc.treeInv).length ? `${factTrees(doc.treeInv).length}` : tr('yoʻq'))),
            h('div', { class: 'row', style: 'gap:6px' },
              h('button', { class: 'btn btn-sm', id: 'trInvBtn', disabled: !host.treeInv, onclick: () => (document.getElementById('trInvFile') as HTMLInputElement | null)?.click() }, tr('Fayl yuklash')),
              ...(inRegistry(doc.origin) ? [h('button', { class: 'btn btn-sm', id: 'trRegBtn', disabled: !host.treeInv || !doc.site?.rings?.[0]?.length, title: REG_ATTR, onclick: () => void loadReg() }, tr('Toshkent reyestridan'))] : []),
              ...(doc.treeInv?.length ? [h('button', { class: 'btn btn-sm btn-ghost', id: 'trInvDel', onclick: () => { if (host.treeInv) { doc = host.treeInv([]); memo.clear(); render(); } } }, tr('Tozalash'))] : []),
              h('input', { type: 'file', id: 'trInvFile', accept: '.csv,.txt,.geojson,.json,.dxf', hidden: true, onchange: (e: Event) => { const f = (e.target as HTMLInputElement).files?.[0]; if (!f || !host.treeInv) return; void f.text().then(t => { try { const r = parseTrees(f.name, t); if (!r.trees.length) { toast(tr('Fayldan daraxt topilmadi: ustunlar lon/lat yoki x/y (UTM 42N) boʻlishi kerak')); return; } doc = host.treeInv!(r.trees); memo.clear(); render(); toast(tf('${n} ta daraxt yuklandi', { n: r.trees.length }) + (r.skipped ? ` · ${tf('${n} ta qator oʻtkazildi', { n: r.skipped })}` : '')); } catch { toast(tr('Faylni oʻqib boʻlmadi')); } }); } })),
            h('span', { class: 't-small' }, tr('CSV (lon, lat yoki x, y — UTM 42N; tur, diametr, holat), GeoJSON nuqtalar yoki DXF (POINT, CIRCLE, blok). DWG ni DXF ga saqlab yuklang. OSM daraxtlari bilan birlashtiriladi.')),
            ...(inRegistry(doc.origin) ? [h('span', { class: 't-small' }, tr('Toshkent: daraxtlar reyestri (tur, diametr, toj). Bino yoki qatnov qismi ostidagi daraxtga huquqiy qaror — VMQ-464, VMQ-86 (15-ilova), VMQ-342 boʻyicha; yakuniy qaror — Ekologiya boshqarmasi.'))] : [])] : []),
          ...(o.kind === 'xizmat' ? [h('div', { class: 'glabel' }, h('span', {}, tr('Xizmat turi'))), h('div', { class: 'tiles c2', id: 'shSvc', role: 'group', 'aria-label': tr('Xizmat turi') }, ...SERVICES.map(sv => tile({ 'data-svc': sv.id, 'aria-pressed': (o.svc ?? 'mtm') === sv.id, title: tr(sv.note), onclick: () => set({ svc: sv.id }) }, tr(sv.name), `${sv.r} m`)))] : []),
        ] : []),
        // c74: grafika shabloni (ranglar, chiziq, atrof, daraxtlar) — varaq sozlamasi; «Barcha varaqlarga» — butun albomga
        ...((o.mode ?? 'reja') === 'reja' || o.mode === 'akso' ? [
          h('div', { class: 'glabel', 'data-sec': 'gstyle', 'data-akg': 'shablon' }, h('span', {}, tr('Grafika shabloni')), h('span', {}, tr(gstyleById(o.gstyle).name))),
          gstylePicker('shGStyle', o.gstyle, v => set({ gstyle: v === 'joriy' ? undefined : v })),
          ...(o.kind === 'parsel' && (o.mode ?? 'reja') === 'reja' ? [h('div', { class: 'field' }, h('label', {}, tr('Yer uchastkalari')), h('div', { class: 'seg sm', id: 'shParcel' }, ...([['rang', 'Funksiya rangida'], ['kulrang', 'Bir xil kulrang']] as const).map(([k, t]) => h('button', { 'data-parcel': k, 'aria-pressed': (o.parcel ?? 'rang') === k, onclick: () => set({ parcel: k === 'rang' ? undefined : k }) }, tr(t))))),
            ...(o.parcel === 'kulrang' ? [greyPick(o)] : [])] : []),
          h('button', { class: 'btn btn-sm btn-block', id: 'shGStyleAll', onclick: () => { const g = O().gstyle; sheets = sheets.map(x => ({ ...x, opts: { ...x.opts, gstyle: g } })); persist(); render(); toast(tf('Shablon ${n} varaqqa qoʻllandi', { n: sheets.length })); } }, tr('Barcha varaqlarga qoʻllash')),
          h('span', { class: 't-small' }, tr('Shablon funksiyalar ranglarini, atrof (och fon xarita), chiziq qalinligini va daraxtlarni almashtiradi. Shartli belgilar tuzilishi oʻzgarmaydi.'))] : []),
        h('div', { class: 'glabel', 'data-sec': 'sheet', 'data-akg': 'varaq' }, h('span', {}, tr('Varaq'))),
        h('div', { class: 'field' }, h('label', {}, tr('Format')), h('div', { class: 'seg sm', id: 'gxPaper' }, ...(['fit', 'A4', 'A3', 'A2', 'A1', 'A0'] as Paper[]).map(p => h('button', { 'data-v': p, 'aria-pressed': o.paper === p, onclick: () => set({ paper: p }) }, p === 'fit' ? tr('Moslash') : p)))),
        h('div', { class: 'field' }, h('label', {}, tr('Yoʻnalish')), h('div', { class: 'seg sm', id: 'gxOrient' }, h('button', { 'data-v': 'true', 'aria-pressed': o.landscape, disabled: o.paper === 'fit', onclick: () => set({ landscape: true }) }, tr('Yotiq')), h('button', { 'data-v': 'false', 'aria-pressed': !o.landscape, disabled: o.paper === 'fit', onclick: () => set({ landscape: false }) }, tr('Tik')))),
        h('div', { class: 'field', 'data-akg': o.mode === 'akso' ? 'hide' : null }, h('label', {}, tr('Masshtab')),
          h('div', { class: 'tiles c3', id: 'gxScale' }, tile({ 'data-scale': 0, 'aria-pressed': !o.scale, onclick: () => set({ scale: 0 }) }, tr('Avto'), ''), ...SCALES.map(v => tile({ 'data-scale': v, 'aria-pressed': o.scale === v, onclick: () => set({ scale: v }) }, `1:${v.toLocaleString('ru-RU')}`, ''))),
          h('div', { class: 'row', style: 'gap:6px;align-items:center' }, h('span', { class: 't-small', style: 'white-space:nowrap' }, tr('Ixtiyoriy') + ' 1:'), custom)),
        h('div', { class: 'row', style: 'gap:6px;align-items:flex-start' }, h('span', { class: 't-small', style: 'flex:1' }, tf('Tavsiya: 1:${s} — hudud ${ha} ga.', { s: rec.scale.toLocaleString('ru-RU'), ha: fmt(ha, 1) })), h('span', { class: 'chip warn', title: tr('VM 497-son qarori va ShNQ 2.07.01-23 masshtabni koʻrsatmaydi — amaliyotdagi odat, tasdiqlanmagan') }, tr('andoza')),
          o.scale !== rec.scale ? h('button', { class: 'btn btn-sm', id: 'gxRec', onclick: () => set({ scale: rec.scale }) }, tr('Qoʻllash')) : ''),
        ...((o.mode ?? 'reja') === 'reja' ? [
        h('div', { class: 'glabel', 'data-sec': 'lbl' }, h('span', {}, tr('Yozuvlar')), h('span', {}, `${last.labels.full} / ${last.labels.total} ${tr('toʻliq')}`)),
        h('div', { class: 'seg sm', id: 'gxLabels' }, ...LABEL_MODES.map(m => h('button', { 'data-lmode': m.id, title: tr(m.name), 'aria-pressed': (o.labelMode ?? 'auto') === m.id, onclick: () => set({ labelMode: m.id as LabelMode }) }, tr(({ auto: 'Avto', full: 'Toʻliq', codeArea: 'Kod + ga', code: 'Kod', off: 'Yoʻq' } as Record<string, string>)[m.id])))),
        h('span', { class: 't-small' }, tr('Kod 3,5 mm, qolgani 2,5 mm (GOST 2.304-81). Sigʻmagani «Yer uchastkalari» jadvalida.'))] : []),
        h('div', { class: 'group sh-frows', 'data-akg': 'varaq' },
          frow('deco', tr('Bezaklar'), `${nDeco} / ${decos.length}`, () => [
            h('div', { class: 'group flat' }, ...decos.map(([k, t]) => h('div', { class: 'li' }, check(h('span', { class: 'k' }, tr(t)), { checked: k === 'band' ? bandOn(o) : !!S[k], 'data-show': k, onchange: v => set({ show: { ...S, [k]: v } }) })))),
            S.grid ? h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Toʻr qadami'), h('span', { class: 'sub' }, tr('0 — avtomatik'))), stepper({ label: tr('Toʻr qadami'), min: 0, max: 2000, step: 50, value: o.gridStep ?? 0, unit: 'm', onchange: v => set({ gridStep: v }) })) : '',
            h('div', { class: 'field' }, h('label', {}, tr('Shrift')), dropdown({ 'aria-label': tr('Shrift'), id: 'gxFont', onchange: v => set({ font: v }) }, FONTS.map(f => ({ value: f, label: f, selected: (o.font ?? 'Archivo') === f }))))]),
          // 17.12: reja qatlamlari aksonometriya rasmiga taʼsir qilmaydi — akso varagʻida koʻrsatilmaydi
          o.mode === 'akso' && aksoNew() ? '' : frow('lay', tr('Qatlamlar'), `${nLay} / ${SHEET_LAYERS.length}`, () => SHEET_LAYERS.map(l => layerRow(l.id))),
          frow('stamp', tr('Sarlavha va shtamp'), o.title || doc.name, () => {
            const inp = (id: string, label: string, val: string, on: (v: string) => void, ph = '') => { const e = h('input', { class: 'input', type: 'text', id, value: val, placeholder: ph, 'aria-label': label }) as HTMLInputElement; e.onchange = () => on(e.value); return h('div', { class: 'field' }, h('label', { for: id }, label), e); };
            const st = o.stamp ?? {};
            return [inp('gxTitle', tr('Sarlavha'), o.title, v => set({ title: v }), doc.name),
              inp('gxSheet', tr('Varaq nomi'), st.sheet ?? '', v => set({ stamp: { ...st, sheet: v } }), tr(SHEET_KINDS.find(k => k.id === o.kind)!.name)),
              inp('gxAuthor', tr('Muallif'), st.author ?? '', v => set({ stamp: { ...st, author: v } })),
              inp('gxNum', tr('Varaq raqami'), st.num ?? '', v => set({ stamp: { ...st, num: v } }), `MR-${String(cur + 1).padStart(2, '0')} · ${cur + 1} / ${sheets.length}`),
              h('span', { class: 't-small' }, `${tr('Sana')}: ${new Date().toLocaleDateString('ru-RU')}`)];
          }),
          frow('style', tr('Uslub'), styles.length ? `${styles.length}` : '', () => [
            h('div', { class: 'row', style: 'gap:6px' }, styleName, h('button', { class: 'btn btn-sm', id: 'shStyleSave', onclick: () => { const n = styleName.value.trim() || `${tr('Uslub')} ${styles.length + 1}`; const { title: _t, stamp: _s, center: _c, rot: _r, ...rest } = O(); void _t; void _s; void _c; void _r; styles = [...styles, { id: uid('st_'), name: n, opts: rest as unknown as Record<string, unknown> }]; persist(); render(); } }, tr('Saqlash'))),
            h('button', { class: 'btn btn-sm btn-block', id: 'shStyleReset', onclick: () => set({ ...norm({ kind: O().kind }), title: O().title, stamp: O().stamp, center: O().center, rot: O().rot }) }, tr('Asliga')),
            styles.length ? h('div', { class: 'group' }, ...styles.map(st => h('div', { class: 'li' }, h('span', { class: 'k' }, st.name), h('button', { class: 'btn icon-btn btn-sm btn-ghost', 'aria-label': tr('Oʻchirish'), onclick: () => { styles = styles.filter(x => x !== st); persist(); render(); } }, svgIcon(IC.trash))))) : '',
            h('span', { class: 't-small' }, tr('Uslub loyiha faylida saqlanadi va «Namuna» qatoriga qoʻshiladi.'))])),
        h('details', { class: 'how', 'data-akg': 'varaq' }, h('summary', {}, svgIcon(IC.info), tr('Qanday ishlaydi')), h('div', {}, tr('SVG va PDF haqiqiy oʻlchamda (mm), har qatlam alohida nomli guruh — Illustrator va Inkscape qatlamlarni koʻradi. Masshtab «Avto» — hudud tanlangan formatga hoshiyalar va oʻng ustun bilan sigʻadigan eng yirik standart masshtab. Master reja uchun masshtab meʼyorda yoʻq (VM 497-son qarori, ShNQ 2.07.01-23) — tavsiya «andoza». Varaq doim oq.')))),
      h('div', { class: 'sh-foot' }, dl, toCh));
    if (o.mode === 'akso' && aksoNew()) aksoList(o);
  }

  function render(): void {
    const keep = side.querySelector('.sh-scroll')?.scrollTop ?? 0;
    last = run(O());
    view.innerHTML = last.svg.replace(/^<\?xml[^>]*>\s*/, '');
    const s = view.querySelector('svg')!; s.removeAttribute('width'); s.removeAttribute('height');
    lens.replaceChildren(h('div', { class: 'sh-lensin', html: last.svg.replace(/^<\?xml[^>]*>\s*/, '').replace(/width="[^"]*mm" height="[^"]*mm"/, 'width="100%" height="100%"') }));
    const o = O();
    info.replaceChildren(h('span', {}, `${o.paper === 'fit' ? tr('Moslash') : o.paper} · ${fmt(last.widthMm, 0)} × ${fmt(last.heightMm, 0)} mm · ${o.mode === 'qavat' || o.mode === 'akso' || o.mode === 'uy' || o.mode === 'shaxmatka' ? (innerLabel.get(last) ?? '') : `M 1:${last.scale}`}${host.ctx || o.mode === 'qavat' || o.mode === 'uy' || o.mode === 'shaxmatka' ? '' : ` · ${tr('atrof yuklanmagan')}`}`));
    const n = sheetChecks(last, o, tr).filter(c => !c.ok).length;
    checksBtn.className = `chip ${n ? 'warn' : 'ok'} sh-checks`; checksBtn.replaceChildren(h('i'), n ? tf('${n} ta eslatma', { n }) : tr('Eslatma yoʻq'));
    renderList(); renderSide(); applyZoom(); drawSel(); drawCompass(o);
    const sc = side.querySelector('.sh-scroll'); if (sc) sc.scrollTop = keep;
  }

  document.body.append(wrap);
  document.addEventListener('keydown', onKey);
  render();
  requestAnimationFrame(applyZoom);
  new ResizeObserver(() => { if (!zoom) applyZoom(); }).observe(view);
}

/** Varaq nomi — roʻyxatda va «Albom tarkibi» oynasida (10.12: openGraphics ichidan chiqarildi) */
function nameOf(doc: Project, o: SheetOpts, plans: ReturnType<typeof planApartments>, houses: ReturnType<typeof houseTypes>): string {
  if (o.stamp?.sheet) return tr(o.stamp.sheet); if (o.mode === 'fazalar') return tr('Qurilish navbatlari ketma-ketligi'); if (o.mode === 'smeta') return tr('Yiriklashtirilgan smeta'); if (o.mode === 'moliya') return tr('Moliyaviy natija'); if (o.mode === 'sezgirlik') return tr('Sezgirlik tahlili'); if (o.mode === 'swot') return tr('SWOT tahlili'); if (o.mode === 'tia') return tr('Moliyaviy-iqtisodiy model'); if (o.mode === 'kesim') { const c = doc.cuts?.find(x => x.id === o.cut) ?? doc.cuts?.[0]; return `${tr('Koʻcha profili')} ${c ? `${c.label}–${c.label}` : '—'}`; } if (o.mode === 'siluet') { if (o.sec === '*') return `${tr('Kesim va fasad')} · ${tr('barcha kesimlar')}`; const c = doc.sections?.find(x => x.id === o.sec) ?? doc.sections?.[0]; return `${tr('Kesim va fasad')} ${c ? `${c.label}–${c.label}` : '—'}`; } if ((o.mode ?? 'reja') === 'reja' && o.kind === 'xizmat') return `${tr('Xizmat radiusi')} · ${tr(SERVICES.find(x => x.id === (o.svc ?? 'mtm'))?.name ?? '')}`; if (o.mode === 'uy' && houses.length) { const T = houses[Math.max(0, Math.min(houses.length - 1, (o.plan?.floor ?? 1) - 1))]; return `${tr(T.name)} · ${tf('${n}-qavat', { n: Math.max(1, Math.min(T.floors, o.plan?.grp ?? 1)) })}`; } if (o.mode === 'shaxmatka') { if (o.shx?.scope === 'loyiha') return tr(o.shx?.insol ? 'Insolyatsiya shaxmatkasi' : 'Loyiha shaxmatkasi'); const bi = Math.max(0, Math.min(plans.length - 1, o.shx?.bi ?? 0)); return `${tr(`${bi + 1}-bino`)} · ${tr(o.shx?.insol ? 'insolyatsiya' : 'shaxmatka')}`; } if (o.mode === 'qavat' && plans.length) { const bi = Math.max(0, Math.min(plans.length - 1, (o.plan?.floor ?? 1) - 1)), g = sheetGroup(plans[bi], o.plan?.grp); return `${tr(`${bi + 1}-bino`)} · ${tr(groupName(g))}`; } return tr(SHEET_KINDS.find(k => k.id === o.kind)!.name);
}

/** Akso varagʻi legendasi (mm): chap pastki burchakda, faqat bor toifalar; legenda boʻsh boʻlsa — hech narsa */
function axoLegendSvg(look: string | undefined, items: { color: number; label: string; hatch?: boolean }[], vx: number, vy: number, vh: number): string {
  if (!items.length) return '';
  const title = look === 'qavatlilik' ? tr('Qavatlar soni') : look === 'kontekst' ? tr('Loyiha va kontekst') : tr('Saqlanadi va buziladi');
  const hex = (c: number) => '#' + c.toString(16).padStart(6, '0'), lh = 5, w = 46, h = 8 + items.length * lh, x = vx + 4, y = vy + vh - h - 4;
  const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
  return `<g data-axo-legend="1"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" fill-opacity=".92" stroke="#d7d4cd" stroke-width=".2"/>`
    + `<text x="${x + 3}" y="${y + 5}" font-size="2.8" font-weight="600" fill="#1d1d1b">${esc(title)}</text>`
    + items.map((it, i) => { const yy = y + 8 + i * lh; return `<rect x="${x + 3}" y="${yy}" width="6" height="3.4" fill="${hex(it.color)}"${it.hatch ? ' fill-opacity=".35" stroke="#c0392b" stroke-width=".3" stroke-dasharray=".8 .6"' : ' stroke="#8f8a80" stroke-width=".15"'}/><text x="${x + 11}" y="${yy + 2.8}" font-size="2.6" fill="#3a3936">${esc(tr(it.label))}</text>`; }).join('')
    + '</g>';
}
