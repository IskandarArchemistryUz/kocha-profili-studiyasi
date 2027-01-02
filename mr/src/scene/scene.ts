/**
 * Yagona 3D sahna (three.js). 2D reja — shu sahnaning yuqoridan turgan ortografik kamerasi,
 * alohida xarita kutubxonasi yoʻq. Koordinatalar: X — sharq, Z — janub (−shimol), Y — yuqoriga, metrda.
 * Sahna faqat oʻzgarishda chiziladi (render on demand) — boʻsh turganda protsessorni yuklamaydi.
 */
import { cutGeom } from '../core/streetcut';
import { lenLimit, jointOpt, jointScheme, projCut } from '../core/seysmik';
import { projNorm } from '../core/projnorm';
import { withPN } from '../core/plannorm';
import { bLevels } from '../core/levels';
import { bkDunyo, bkShakl } from '../core/bkshakl';
import { bkBino, bkTomi } from './bkbino';
import { toliqOl, toliqSoni, type ToliqQism } from './bktoliq';   // 24.12: Binokorda tahrirlangan bino
import { prodChecks } from '../core/prodcheck';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SafeOrbitControls as OrbitControls } from './orbit';
import { WorldBatcher } from './batch';
import type { LngLat, Project, Shade } from '../core/doc';
import { frame, centroid, area, signedArea, type XY } from '../core/geo';
import { markLines, accStalls } from '../core/parkplan';
import type { ContextBundle } from '../context/load';
import { terrainSampler } from '../context/tiles';
import { buildContext, buildingMeshes, houseRoofRise, satTint, type ContextScene, type HeightFn } from './context3d';
import { applyVisibility, buildUserLayer, geomKey, paintUserLayer, type UL3D } from './userlayers3d';
import type { ULFeature, UserLayerMeta } from '../core/userlayers';
import { endShapes } from '../core/streetends';
import { projectStreetsGeo, CURB_R, CURB_R_RECON, clipLineToRings, tashqiYollar } from './streets3d';
import { siteMask, outsideAs, siteFogUniforms, withSiteFog } from './siteFade';
import { fogField, fogLimit, fogRange, FOG_R, insideRings } from './fog';
import { CC } from './context3d';
import { computePlan, drawingFaces, pointIn, interiorPoint, corridor, offsetLine } from '../core/plan';
import { reachCarriage, crossing, openOnEdge } from '../core/firelink';
import { limitZones, hatchSegs, isActive, bufferLocal, szzOf, type Limit } from '../core/limits';
import { profileById, profileWidth } from '../core/profiles';
import polygonClipping, { type MultiPolygon } from 'polygon-clipping';
import { tozala } from './tozakadr';
import { TOZA, hintBilan, ochiqSuv, yopiqSuv, suvEn } from '../core/pasport';
import { rakurslar, rakurslarQosh, kesimOraliq, type RkCam, type RkTree } from './rakurslar';
import { entryRing } from '../core/parkentry';
import { MATS, roofParts, wallColor, shapeOf, roofUseOf, baseFloors, roofFloors, roofRise, type RoofPart } from '../core/roof';
import { isRail } from '../core/tomtosiq';
import type { RoofBox } from '../core/tomust';
import { roofZones } from '../core/tomzona';
import { pvFlat, pvSlope, MOD, type PvRun, type V3 } from '../core/pvlayout';
import { ROOF_EDGE } from '../core/tomust';
import { groupRoofs } from '../core/tomguruh';
import type { Kesim } from '../core/tomkesim';
import { offsetEdges } from '../core/tiers';
import { isConcave, isRidge, isSlant, slantWedge, slantCenter, slantRidge, slantSharedOf } from '../core/slant';
import { winDef, balAt, strSeed, type Bal, type BalPat } from '../core/facade';
import { blankEnds, blankOn } from '../core/ends';
import { buildFacade, emptyGeo, matTexture, tileTexture, roofUV, type PartIn, type FacadeGeo, type Layer } from './facade3d';
import { MOD_W } from '../core/apartments';
import { seams, seamEdges, edgeCover, type Prism3 } from '../core/seams';
import type { Prism } from '../core/sun';
import { LOW_END } from '../core/device';
import { landscape, landscapeCached, primeLandscape, alleyGrass, type Yard } from '../core/landscape';
import { existTrees, streetTrees } from '../core/treespots';
import { tierParts, type TierPart } from '../core/tiers';
import { USES, useDef } from '../core/uses';
import { gstyleById, gsScenePal, sceneBase, sceneTreeCols, type GStyle } from '../core/gstyle';
import { styledTreeMeshes } from './trees3d';
import { fineTrees, fineBuilding, fineApt, fineAptInk, fineFence, offWalls, fineGround, finePlate, fineNumbers, fineColor, fineSeams, fineCuts, fineAhead, fineLabel, fineStreet, fineLimit, nearer, hiddenBy, NumMemo, tallNear, roofSpot, roofSpots, numBack, flatten, flatCtx, fineCtxTrees, paleMap, syncFine, setFinePal, PLATE, type FineNum, type FinePal, type FinePart, type FineRoof, type FineWin } from './nozik';
import { freeRect, modeMax, screenScale, mainAngle, type FreeRect, type LabelMode } from '../core/labels';
import { tr } from '../i18n';
import { paintColor, paintEdge, KEPT_COL, type AxoPaint } from '../core/axopaint';
import type { AxoApply, AxoLayerId, AxoPick } from '../core/axoedit';
import { applyAxo, placeSprites, presentLayers, type AxoScene } from './axoapply';
import { maketGen, type MaketOpts } from './maket';
/** albom surati uslubi (setShotStyle) */
export interface ShotStyle { st: SceneStyle; paint: AxoPaint | null; detail: boolean; win?: StyleDef['win']; gs?: string | null }
import type { AxoKadr } from '../core/axokadr';

export const ZONE_COL: Record<string, number> = Object.fromEntries(USES.map(u => [u.id, u.color]));
const tint = (c: number, k: number) => { const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255, f = (x: number) => Math.round(x + (255 - x) * k); return (f(r) << 16) | (f(g) << 8) | f(b); };
const USE_COL: Record<string, number> = Object.fromEntries(USES.map(u => [u.id, u.id === 'turar' ? 0xf4ece6 : tint(u.color, 0.72)]));
const BASE_COL: Record<string, number> = Object.fromEntries(USES.map(u => [u.id, u.base]));
/** «Albom» uslubida loyiha koʻchalari: och, lekin atrofdan biroz toʻqroq (loyiha ajralib tursin) */
const PART_ALB: Record<string, number> = { avtobus: 0xd8b7ae, tramvay: 0xcfcbc2, trotuar: 0xf2f0eb, yashil: 0xd3e3c4, velo: 0xe7c2b4, parkovka: 0xd9d7d2, qatnov: 0xc8c6c1, chiziq: 0xffffff };
const PART_COL: Record<string, number> = { avtobus: 0xa5473c, tramvay: 0x6b6c72, trotuar: 0xd8d2c6, yashil: 0x9cc77f, velo: 0xc9705a, parkovka: 0x8d9097, qatnov: 0x585b62, chiziq: 0xf4f4f0 };

/** Fasad uslublari: deraza modulda (eni ulushi, tokcha va tepa balandligi, m) */
export type FacadeStyle = 'yoq' | 'klassik' | 'lenta' | 'panorama';
export const FACADE: Record<Exclude<FacadeStyle, 'yoq'>, { name: string; w: number; sill: number; head: number }> = {
  klassik: { name: 'Klassik (alohida derazalar)', w: 0.5, sill: 0.9, head: 2.4 },
  lenta: { name: 'Lenta (gorizontal)', w: 0.86, sill: 0.9, head: 2.3 },
  panorama: { name: 'Panorama (poldan shiftgacha)', w: 0.9, sill: 0.1, head: 2.85 },
};
const texCache = new Map<string, THREE.CanvasTexture>();
/** 07.12 (R1): Fasad uslubida material devor rangi (tom va yon tonlari orasi — yon tomonlarni yorugʻlik ajratadi); jadvalda yoʻq material — null */
function matHex(L: StyleDef | null, id: string): number | null {
  const m = L?.mat?.[id as keyof NonNullable<StyleDef['mat']>]; return m ? mixHex(hexN(m[0]), hexN(m[1]), 0.5) : null;
}
type WinSpec = { id: string; w: number; sill: number; head: number; arch?: boolean };
/** 22.12: yon devorlar guruhini boʻlish — ks qirralari 2-materialda (oynasiz torets). Har yon toʻrtburchak — 6 nuqta */
function splitSides(g: THREE.BufferGeometry, ring: XY[], ks: Set<number>): void {
  const G = g.groups.slice(), P = g.attributes.position; if (g.index) return; g.clearGroups();
  const on = (x: number, y: number): boolean => { for (const k of ks) { const a = ring[k], b = ring[(k + 1) % ring.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; const s = ((x - a[0]) * dx + (y - a[1]) * dy) / L; if (Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / L < 0.02 && s > 0.02 && s < L - 0.02) return true; } return false; };
  for (const q of G) {
    if (q.materialIndex !== 1) { g.addGroup(q.start, q.count, q.materialIndex); continue; }
    for (let i = q.start; i < q.start + q.count; i += 6) { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, sx = 0, sy = 0; for (let j = i; j < i + 6; j++) { const x = P.getX(j), y = -P.getZ(j); sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } void sx; void sy; g.addGroup(i, 6, on((x0 + x1) / 2, (y0 + y1) / 2) ? 2 : 1); }
  }
}
/** Bitta modul (eni modW, balandligi fh) uchun takrorlanadigan deraza teksturasi */
function facadeTex(kind: 'res' | 'shop' | 'glass', spec: WinSpec, fh: number, modW: number, aniso: number, win: StyleDef['win'] = null): THREE.CanvasTexture {
  const key = `${kind}|${spec.id}|${fh}|${modW}|${win ? win.c + win.op : ''}`; const hit = texCache.get(key); if (hit) return hit;
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d')!;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
  const f = kind === 'shop' ? { w: 0.86, sill: 0.15, head: Math.min(fh - 0.5, 3.2), arch: false } : kind === 'glass' ? { w: 0.94, sill: 0.05, head: fh - 0.25, arch: false } : spec;
  const x0 = (1 - f.w) / 2 * S, x1 = (1 + f.w) / 2 * S, y0 = (1 - Math.min(f.head, fh - 0.1) / fh) * S, y1 = (1 - f.sill / fh) * S, ww = x1 - x0;
  const shape = () => { g.beginPath(); if (f.arch) { const r = ww / 2; g.moveTo(x0, y1); g.lineTo(x0, y0 + r); g.arc(x0 + r, y0 + r, r, Math.PI, 0); g.lineTo(x1, y1); g.closePath(); } else g.rect(x0, y0, ww, y1 - y0); };
  // 07.12 (R1): yangi uslublarda deraza — uslub rangida, shaffof (oq maket ustida nozik), yaltirashsiz
  const wc = win ? '#' + mixHex(0xffffff, hexN(win.c), win.op).toString(16).padStart(6, '0') : null;
  g.fillStyle = wc ?? (kind === 'shop' ? '#5d7180' : '#7d93a3'); shape(); g.fill();
  if (!wc) { g.save(); shape(); g.clip(); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x0, y0, ww * 0.35, y1 - y0); g.restore(); }
  g.strokeStyle = wc ? win!.c : '#4b5a64'; g.lineWidth = wc ? 1.5 : 2; shape(); g.stroke();
  // rom (impost) — keng derazalarda
  if (kind === 'res' && ww > S * 0.35) { g.lineWidth = 1.5; g.beginPath(); g.moveTo((x0 + x1) / 2, y0 + (f.arch ? ww / 2 : 0)); g.lineTo((x0 + x1) / 2, y1); g.stroke(); }
  if (kind === 'res' && f.sill > 0.3) { g.fillStyle = '#c9c4ba'; g.fillRect(x0 - 2, y1, ww + 4, 3); }
  g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(0, S - 2, S, 2); // qavatlararo chiziq
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  t.repeat.set(1 / modW, -1 / fh); t.offset.set(0, 1 / fh); t.userData = { w: f.w, sill: f.sill, head: Math.min(f.head, fh - 0.1) };   // chizilgan oyna oʻlchami: taqdimotda bosilgan deraza shu boʻyicha topiladi
  texCache.set(key, t); return t;
}

export const INSOL_BINS: [number, number, string][] = [[0, 0x2b3a67, '< 1 soat'], [1, 0x4a6fa5, '1–2'], [2, 0x7fb3c8, '2–3'], [3, 0xc9e4a5, '3–4'], [4, 0xf6e58d, '4–6'], [6, 0xf9b24e, '≥ 6']];
export function insolColor(h: number): number { let c = INSOL_BINS[0][1]; for (const [t, col] of INSOL_BINS) if (h >= t) c = col; return c; }

/** 22.11: uzoqdan koʻrinadigan asl toj — 20 uchburchak (toʻliq: 80). Umumiy, xotiradan boʻshatilmaydi (userData.cache) */
const LOW_CROWN = new THREE.IcosahedronGeometry(1, 0); LOW_CROWN.userData.cache = true;
function treeMeshes(pts: XY[], H: HeightFn, color = 0x6f9f4c): THREE.Object3D[] {
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color }), pts.length);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.25, 1, 5), new THREE.MeshLambertMaterial({ color: 0x7a6650 }), pts.length);
  const m4 = new THREE.Matrix4();
  pts.forEach((p, i) => {
    const y = H(p[0], p[1]), s = 2.4 + ((i * 37) % 10) / 10, h = 3.5 + ((i * 53) % 10) / 5;
    m4.compose(new THREE.Vector3(p[0], y + h + s * 0.6, -p[1]), new THREE.Quaternion(), new THREE.Vector3(s, s, s)); crown.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(p[0], y + h / 2 + 0.3, -p[1]), new THREE.Quaternion(), new THREE.Vector3(1, h + 0.6, 1)); trunk.setMatrixAt(i, m4);
  });
  crown.castShadow = true; crown.renderOrder = 12; trunk.renderOrder = 12; crown.userData.tree = 'crown'; trunk.userData.tree = 'trunk';
  crown.userData.fullGeo = crown.geometry;   // 22.11: «Sodda»da juda uzoqdan LOW_CROWN bilan almashtiriladi
  return [crown, trunk];
}

/** Taqdimot sahnasi uchun manba (Scene3D.taqdimotga): yerdan balandlik H, podyezd va daraxtlar, old plan va kesim yuzasi quruvchilari */
export interface TaqdimotManba {
  loyiha: THREE.Object3D[]; atrof: THREE.Object3D[]; H: HeightFn; relyef: boolean; daraxt: RkTree[]; podyezd: XY[]; /** quyosh azimuti */ quyosh: number;
  /** koʻrinib turgan atrof binolari */ bino: Prism[]; /** quyosh hisobi uchun hamma bino — kvartiralar insolyatsiyasidagi (ui/editor runApts) bilan bir xil */ prizma: Prism[];
  old(f: NonNullable<RkCam['fg']>): THREE.Group; kesim(c: NonNullable<RkCam['cut']>): THREE.Group;
}
/** Vaqtinchalik guruhni xotiradan boʻshatish */
const tashla = (g: THREE.Object3D): void => g.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); });
export type ViewMode = 'plan' | 'axo' | 'persp';
import { STYLE_PAL, type SceneStyle } from './styles';
import { bgOverlay, bgOverlaySig } from '../bogshunos/mroverlay';
export { STYLES, type SceneStyle } from './styles';
import { STYLE2, LOOK_BASE, hexN, tone, toneBld, ulPaper, zoneHex, mixHex, type StyleDef, type SceneStyle2 } from './styles2';
export { STYLES2, STYLE2, STYLE_DEFAULT, STYLE_V, startStyle, type SceneStyle2 } from './styles2';
/** kadr nisbatlari (eni/boʻyi) */
export const FRAMES: { id: string; name: string; r: number }[] = [
  { id: 'erkin', name: 'Erkin', r: 0 }, { id: '16:9', name: '16:9', r: 16 / 9 }, { id: '3:2', name: '3:2', r: 1.5 }, { id: '4:3', name: '4:3', r: 4 / 3 },
  { id: '1:1', name: '1:1', r: 1 }, { id: '4:5', name: '4:5', r: 0.8 }, { id: '9:16', name: '9:16', r: 9 / 16 }, { id: 'A', name: 'A · √2', r: Math.SQRT2 },
];
export const LENSES = [18, 24, 28, 35, 50, 85];
const lensFov = (mm: number) => 2 * Math.atan(24 / (2 * mm)) * 180 / Math.PI;
const PART_ARC: Record<string, number> = { avtobus: 0xf0e4df, tramvay: 0xebe9e4, trotuar: 0xf8f7f4, yashil: 0xeaeee4, velo: 0xf1e6e1, parkovka: 0xeeedea, qatnov: 0xe6e5e1, chiziq: 0xffffff };
const PART_MIN: Record<string, number> = { avtobus: 0xc4c4c4, tramvay: 0xc9c9c9, trotuar: 0xfafafa, yashil: 0xececec, velo: 0xe4e4e4, parkovka: 0xe2e2e2, qatnov: 0xcfcfcf, chiziq: 0xffffff };

/** Tungi rejim: dizayn tizimi `bg` (#121212) ga yaqin, yer biroz ochroq — binolar va hovlilar ajralib turadi */
const DARK = { bg: 0x161615, ground: 0x252523, gridTint: 0x3a3a38 };
/** Past qavatli uylar uchastkasi devori balandligi, m (andoza) */
const FENCE_H = 1.8;
/** loyiha koʻchasi qatlamlari: asfalt turidagilar (tashqi qism kontekst asfalti rangida) */
const ASPH_K = /^(qatnov|avtobus|tramvay|parkovka|velo)$/;
/** 08.12 (egasi): yoʻllar uslubda biroz koʻrinsin — atrof yoʻli juda oz, loyiha yoʻli undan biroz toʻqroq (uslub chizigʻi tomon) */
const ROAD_CTX = 0.22, ROAD_SITE = 0.4;
/** 09.12: tanlangan cheklov rangi (sahnada ajratish) */
const LIM_ACC = 0x1f6fd1;
const C = { ground: 0xeceae5, grid: 0xd9d6cf, gridMajor: 0xc6c2b9, site: 0xf3e3b4, siteLine: 0xc0392b, bld: 0xf7f6f2, bldSel: 0xcfe0f1, roof: 0xdedad2, edge: 0x3c3c3c, preview: 0x2a6fb0 };

const bbox = (r: XY[]): [number, number, number, number] => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of r) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a, b, c, d]; };

/**
 * GLB eksportidan oldin (02.11, egasi: «master rejani Joyshunosga yuborsam ochilmayapti»): glTF da Int32 / Uint32 / Float64 atributlar
 * (5124 va h.k.) yoʻq — GLTFExporter ularni yozadi, lekin GLTFLoader oʻqiyolmaydi. Tanlash uchun xizmat atributlari (`fid` — foydalanuvchi
 * qatlamlari va OSM binolari) faqat ilova ichida kerak — klon geometriyadan olib tashlanadi (asl sahna oʻzgarmaydi).
 */
export function glbSafe(root: THREE.Object3D): void {
  const seen = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  root.traverse(o => {
    const m = o as THREE.Mesh; if (!m.geometry) return;
    const g = m.geometry, bad = Object.keys(g.attributes).filter(k => { const a = g.attributes[k] as THREE.BufferAttribute; return a.array instanceof Int32Array || a.array instanceof Uint32Array || a.array instanceof Float64Array; });
    if (!bad.length) return;
    let c = seen.get(g); if (!c) { c = g.clone(); for (const k of bad) c.deleteAttribute(k); seen.set(g, c); }
    m.geometry = c;
  });
}

/** Ortho kamera koʻrsatadigan yarim balandlik, m */
export const orthoHalf = (o: { userData: Record<string, unknown>; zoom: number }): number => ((o.userData.s as number) || 200) / (o.zoom || 1);
/** Saqlangan reja / akso masshtabi: `half` boʻyicha; eski koʻrinishda (half yoʻq) — boshlangʻich 190 m va saqlangan zoom, har safar bir xil */
export const savedOrtho = (v: { zoom: number; half?: number }): { s: number; zoom: number } => v.half && v.half > 0 ? { s: v.half, zoom: 1 } : { s: 190, zoom: v.zoom || 1 };
export class Scene3D {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private persp: THREE.PerspectiveCamera;
  private ortho: THREE.OrthographicCamera;
  private cam: THREE.Camera;
  private ctl: OrbitControls;
  private world = new THREE.Group();
  /** 09.12: jonli kadrda bir xil materialli obyektlar paketlanadi (chizish chaqiruvlari 5 230 → yuzlab); tanlangan bino — alohida */
  readonly batch = new WorldBatcher(this.world, o => !!this.selected && o.userData.bid === this.selected);
  private prev = new THREE.Group();
  private ground: THREE.Mesh;
  private ray = new THREE.Raycaster();
  private dirty = true;
  private raf = 0;
  mode: ViewMode = 'plan';
  private selected: string | null = null;
  private selBlock: number | null = null;
  /** 02.11: tanlangan cheklov (1-qadam, 4-boʻlim) */
  private selLimit: string | null = null;
  private selStreet: string | null = null;
  private lastDoc: Project | null = null;
  private grid: THREE.Object3D[] = [];
  private ctx: ContextScene | null = null;
  private ctxKey = '';
  private tex: { blob: Blob; t: THREE.Texture } | null = null;
  private sun!: THREE.DirectionalLight;
  /** fasad uslubi (koʻrinish tanlovi, hujjatda emas) */
  facade: FacadeStyle = 'klassik';
  /** relyef balandligi (markazga nisbatan, m) — loyiha elementlari shu sathga qoʻyiladi */
  H: HeightFn = () => 0;
  onPick?: (id: string | null) => void;

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: !Scene3D.LOW, preserveDrawingBuffer: true });   // 18.11 (T3): telefonda silliqlashsiz (piksel zichligi ≥ 1,5 — sezilmaydi)
    this.renderer.setPixelRatio(this.basePR());
    this.renderer.debug.checkShaderErrors = false;   // 22.11: sheyder xatolari tekshiruvi oʻchiq — har dastur uchun sinxron getProgramInfoLog kutilmaydi (birinchi kadr tezroq; chizish oʻzgarmaydi)
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // 02.11 (egasi: «sahna juda ogʻir»): soya xaritasi faqat sahna mazmuni yoki quyosh oʻzgarganda qayta chiziladi — kamera aylanganda emas
    // (soya kamerasi koʻrinishga bogʻliq emas: atrofdagi qutiga qotirilgan). Avval har kadrda soya oʻtishi ham chizilardi — chizish chaqiruvlari ikki baravar
    this.renderer.shadowMap.autoUpdate = false;
    host.appendChild(this.renderer.domElement);
    // 16.12: Bogʻshunos hovli varianti (boshqa sahifada) yuborilsa yoki olib tashlansa — faqat hovlilar qatlami qayta chiziladi
    const bgRe = () => { if (this.lastDoc) this.refreshYards(this.lastDoc); };
    window.addEventListener('storage', (e: StorageEvent) => { if (e.key?.startsWith('bg-mr:')) bgRe(); });
    window.addEventListener('pageshow', (e: PageTransitionEvent) => { if (e.persisted) bgRe(); });
    this.scene.background = new THREE.Color(0xf4f3f1);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xb9b2a4, 1.6); this.scene.add(hemi); this.hemi = hemi;
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-300, 500, 250); sun.castShadow = true;
    sun.shadow.mapSize.setScalar(Scene3D.LOW ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -400, right: 400, top: 400, bottom: -400, near: 1, far: 2000 }); Scene3D.shadowBias(sun);
    this.scene.add(sun); this.sun = sun;

    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(200000, 200000), new THREE.MeshLambertMaterial({ color: C.ground }));
    this.ground.rotation.x = -Math.PI / 2; this.ground.receiveShadow = true; this.ground.name = 'yer';
    this.scene.add(this.ground);
    const g1 = new THREE.GridHelper(2000, 200, C.grid, C.grid); g1.position.y = 0.01; (g1.material as THREE.Material).transparent = true; (g1.material as THREE.Material).opacity = 0.55;
    const g2 = new THREE.GridHelper(2000, 20, C.gridMajor, C.gridMajor); g2.position.y = 0.02;
    this.scene.add(g1, g2, this.world, this.prev, this.batch.group); this.grid = [g1, g2];
    this.batch.onReady = () => this.invalidate(false);

    this.persp = new THREE.PerspectiveCamera(35, 1, 0.5, 40000);
    this.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -10000, 10000);
    this.cam = this.persp;
    this.ctl = new OrbitControls(this.persp, this.renderer.domElement);
    this.ctl.addEventListener('change', () => this.onCtl());
    this.setView('plan', true);

    // uzoqlashtirish chegarasida yana gʻildirak «tashqariga» — dunyo xaritasi ochiladi (editor: onZoomOutLimit).
    // capture: OrbitControls dan OLDIN oʻlchanadi (aks holda «oldin» allaqachon yaqinlashtirilgan qiymat boʻlib, har gʻildirakda ochilib ketardi);
    // faqat kamera haqiqatan chegarada (minZoom / maxDistance) boʻlsa.
    this.renderer.domElement.addEventListener('wheel', e => {
      if (e.deltaY <= 0 || !this.onZoomOutLimit || !this.ctl.enabled) return;
      const before = this.viewExtent().r;
      requestAnimationFrame(() => {
        const after = this.viewExtent().r;
        const atCap = this.cam === this.ortho ? this.ortho.zoom <= this.ctl.minZoom * 1.001 : this.cam.position.distanceTo(this.ctl.target) >= this.ctl.maxDistance * 0.999;
        if (atCap && after <= before * 1.002 && before > 800) this.onZoomOutLimit?.();
      });
    }, { passive: true, capture: true });
    new ResizeObserver(() => this.resize(false)).observe(host);
    this.resize();
    const loop = () => { this.raf = requestAnimationFrame(loop); if (this.liteDirty && !this.long) { this.liteDirty = false; this.applyLite(true); }
      if (this.live) { const t = performance.now(), dt = this.liveT ? Math.min(0.1, (t - this.liveT) / 1000) : 0; this.liveT = t; if (this.live.tick(dt)) this.dirty = true; }   // 17.12 jonli shamol: soyasiz qayta chizish
      if (this.dirty && !this.long) { this.dirty = false; this.noteFrame(); if (this.shadowDirty) { this.shadowDirty = false; this.renderer.shadowMap.needsUpdate = true; } const c = this.rcam(); this.fitSprites(c); this.fogGain(); const undo = this.batch.begin(); try { this.renderer.render(this.scene, c); } finally { undo(); } } };
    loop();
  }

  /** shadow = false — faqat kamera oʻzgardi (soya xaritasi qayta chizilmaydi) */
  /**
   * 09.12 (egasi: bino yonidagi soyada oq chiziqchalar): bias chuqurlik oraligʻiga nisbatan — eski −0,0005 atrof bilan (far 4000) ≈ 2 m edi,
   * soya bino tagidan uzilib, oraligʻida tishli oq chiziqlar qolardi. Endi ≈ 0,2 m + normalBias (akne boʻlmasin).
   */
  static shadowBias(sun: THREE.DirectionalLight): void { const c = sun.shadow.camera; sun.shadow.bias = -0.2 / Math.max(1, c.far - c.near); sun.shadow.normalBias = 0.1; }
  invalidate(shadow = true): void { this.dirty = true; if (shadow) this.shadowDirty = true; }
  /** 17.12 jonli qatlam (Quyosh va shamol: shamol zarralari): obyekt sahnaga qoʻshiladi, tick har kadrda chaqiriladi —
   *  true qaytarsa kadr qayta chiziladi (soya xaritasi yangilanmaydi). null — olib tashlanadi. Varaq rasmiga tushmaydi. */
  private live: { obj: THREE.Object3D; tick: (dt: number) => boolean } | null = null;
  private liveT = 0;
  setLive(obj: THREE.Object3D | null, tick?: (dt: number) => boolean): void {
    if (this.live) this.scene.remove(this.live.obj);
    this.live = obj && tick ? { obj, tick } : null; if (this.live) this.scene.add(this.live.obj);
    this.liveT = 0; this.invalidate(false);
  }
  private shadowDirty = true;
  /** Uzoqlashtirish chegarasiga yetildi va foydalanuvchi yana uzoqlashtirmoqchi */
  onZoomOutLimit: (() => void) | null = null;
  /** Ortogonal kamera: koʻrinish ≈ 16 km dan oshmasin (perspektivada — maxDistance) */
  private capOrtho(): void { this.ctl.minZoom = Math.min(1, ((this.ortho.userData.s as number) || 200) * 1.6 / 16000); }
  /** kamera oʻzgarganda (sahnadagi HTML belgilarni joylash uchun) */
  onView: (() => void) | null = null;

  dispose(): void { this.batch.dispose(); this.bCache.clear(); clearTimeout(this.lodT); this.facCache.forEach(G => { disposeGeoSet(G.res); disposeGeoSet(G.shop); if (G.lo) disposeGeoSet(G.lo); }); this.facCache.clear(); this.facMats.forEach(m => m.dispose()); this.facMats.clear(); cancelAnimationFrame(this.raf); this.ctl.dispose(); this.renderer.dispose(); this.renderer.domElement.remove(); }

  /** 22.11: soya xaritasi kanvas oʻlchamiga bogʻliq emas (soya kamerasi atrof qutisiga qotirilgan) — oʻlcham yoki piksel zichligi
   *  oʻzgarganda (shadow = false) qayta chizilmaydi. Avval har kamera harakati boshida va oxirida (zichlik 1 ↔ asl) butun soya oʻtishi chizilardi */
  private resize(shadow = true): void {
    this.stopLong();
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.persp.aspect = w / h; this.persp.updateProjectionMatrix();
    const s = (this.ortho.userData.s as number) || 200;
    Object.assign(this.ortho, { left: -s * w / h, right: s * w / h, top: s, bottom: -s }); this.ortho.updateProjectionMatrix();
    this.invalidate(shadow);
  }

  get view(): ViewMode { return this.mode; }

  /** 23.12 (telefon va planshet): bir barmoq suradi, ikki barmoq yaqinlashtiradi va (Aksoda) buradi */
  private _barmoq = false;
  set barmoq(b: boolean) { this._barmoq = b; this.barmoqQoy(); }
  private barmoqQoy(): void { this.ctl.touches = this._barmoq ? { ONE: THREE.TOUCH.PAN, TWO: this.mode === 'plan' ? THREE.TOUCH.DOLLY_PAN : THREE.TOUCH.DOLLY_ROTATE } : { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }; }
  setView(m: ViewMode, first = false): void {
    this.stopLong();
    const target = first ? new THREE.Vector3() : this.ctl.target.clone();
    /* Koʻrinadigan maydonning yarim balandligi (metr) — kamera turiga bogʻliq emas.
       Ortho kamera doim 3000 m uzoqda turadi, shuning uchun masofa emas, s/zoom olinadi. */
    const tanH = Math.tan(THREE.MathUtils.degToRad(this.persp.fov / 2));
    const half = first ? 190
      : this.cam === this.ortho ? ((this.ortho.userData.s as number) || 200) / (this.ortho.zoom || 1)
      : this.cam.position.distanceTo(target) * tanH;
    const h = Math.max(25, half);
    this.mode = m;
    if (this.world) this.syncPv();
    this.ctl.dispose();
    if (m === 'persp') {
      this.cam = this.persp;
      this.persp.position.copy(target).add(new THREE.Vector3(-0.55, 0.62, 0.75).normalize().multiplyScalar(h / tanH));
    } else {
      this.cam = this.ortho;
      this.ortho.userData.s = h; this.ortho.zoom = 1;
      const dir = m === 'plan' ? new THREE.Vector3(0, 1, 0.0001) : new THREE.Vector3(-1, 1.15, 1).normalize();
      this.ortho.position.copy(target).add(dir.multiplyScalar(3000));
    }
    this.ctl = new OrbitControls(this.cam, this.renderer.domElement);
    this.ctl.target.copy(target); this.ctl.enableDamping = false; this.ctl.screenSpacePanning = true;
    this.ctl.zoomSpeed = 1.6; this.ctl.zoomToCursor = true;   // 2,2 — bir gʻildirak qadamida 12 % sakrardi (egasi, 30.10)
    this.capOrtho(); this.ctl.maxZoom = 40; this.ctl.minDistance = 5; this.ctl.maxDistance = 16000;   // katta hudud (chegara boʻyicha, 12 km gacha)
    this.ctl.maxPolarAngle = m === 'persp' ? Math.PI * 0.5 : Math.PI * 0.49;
    if (m === 'plan') { this.ctl.enableRotate = false; this.ctl.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }; }
    else if (this.hand) this.ctl.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    if (this._barmoq) this.barmoqQoy();
    this.ctl.addEventListener('change', () => this.onCtl());
    this.ctl.update(); this.onView?.();
    this.resize();
  }

  /** «Qoʻl»: chap tugma — surish (oʻng — aylantirish) */
  private hand = false;
  setHand(on: boolean): void {
    this.hand = on; if (this.mode === 'plan') return;
    this.ctl.mouseButtons = on ? { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE } : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  }

  /** Kesim: gorizontal (balandlik, m — yer sathidan) yoki vertikal (chiziq, chap tomoni koʻrinadi); null — olib tashlash */
  section: { kind: 'h'; z: number } | { kind: 'v'; a: XY; b: XY } | null = null;
  setSection(s: { kind: 'h'; z: number } | { kind: 'v'; a: XY; b: XY } | null): void {
    this.section = s;
    if (!s) this.renderer.clippingPlanes = [];
    else if (s.kind === 'h') this.renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), s.z)];
    else {
      const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], L = Math.hypot(dx, dy) || 1;
      // chapdagi tomon qoladi: chap normal (−dy, dx) → three: (−dy, 0, −dx)
      const n = new THREE.Vector3(-dy / L, 0, -dx / L);
      this.renderer.clippingPlanes = [new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(s.a[0], 0, -s.a[1]))];
    }
    this.invalidate();
  }

  /** Kamerani bitta binoga yaqinlashtirish */
  frameBuilding(doc: Project, id: string): void {
    const b = doc.buildings.find(x => x.id === id); if (!b) return;
    const fr = frame(doc.origin), r = b.footprint.map(fr.toLocal), xs = r.map(p => p[0]), ys = r.map(p => p[1]);
    this.frameAt((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, Math.max(40, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), b.floors * doc.settings.floorHeight) * 1.6);
  }

  /** Halqa(lar)ga yaqinlashtirish (yer uchastkalari jadvalidan) */
  frameRings(rings: XY[][]): void {
    const pts = rings.flat(), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    this.frameAt((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, Math.max(60, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 1.5);
  }

  /** Chizish asboblari uchun: sichqonchani chap tugma bilan surishni vaqtincha oʻchirish */
  setPanEnabled(on: boolean): void { if (this.mode === 'plan') this.ctl.mouseButtons = { LEFT: on ? THREE.MOUSE.PAN : (null as unknown as THREE.MOUSE), MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }; this.ctl.enableRotate = this.mode !== 'plan' && on; }

  /** Ekran nuqtasi → yer sathidagi mahalliy XY (metr) */
  pick(clientX: number, clientY: number): XY | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.rcam());
    if (this.ctx) { const hit = this.ray.intersectObject(this.ctx.ground, false)[0]; if (hit) return [hit.point.x, -hit.point.z]; }
    const p = new THREE.Vector3();
    return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? [p.x, -p.z] : null;
  }

  /**
   * Yoʻl tanlash uchun nuqta (02.11, egasi: «koʻprikni na oʻchirib boʻladi na ushlab»): koʻtarilgan koʻprik plitasi yoki pandus
   * ustiga bosilsa — urilgan nuqtaning plandagi oʻrni (plita yoʻl oʻqi ustida turadi). Oddiy pick() nur yerni kesgan joyni beradi —
   * 6,5 m balandlikdagi koʻprikda u aksonometriyada yoʻldan 10 m dan uzoqqa tushadi va yoʻl topilmaydi.
   */
  pickRoadPoint(clientX: number, clientY: number): XY | null {
    if (this.ctx) {
      const decks: THREE.Object3D[] = []; this.ctx.group.traverse(o => { if (o.name === 'koʻpriklar' || o.name === 'koʻprik tayanchlari') decks.push(o); });
      if (decks.length) {
        const r = this.renderer.domElement.getBoundingClientRect();
        this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.rcam());
        const hit = this.ray.intersectObjects(decks, false)[0]; if (hit) return [hit.point.x, -hit.point.z];
      }
    }
    return this.pick(clientX, clientY);
  }

  /** Ekran nuqtasidagi bino (bosish bilan tanlash) */
  pickBuilding(clientX: number, clientY: number): string | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.rcam());
    const hit = this.ray.intersectObjects(this.pickables(), false)[0];
    return hit ? (hit.object.userData.bid as string) : null;
  }

  /** Bino sirtidagi nuqta: id, mahalliy XY, devormi (normal gorizontal) */
  pickBuildingHit(clientX: number, clientY: number): { id: string; p: XY; wall: boolean; y: number } | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.rcam());
    const hit = this.ray.intersectObjects(this.pickables(), false)[0]; if (!hit) return null;
    const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
    return { id: hit.object.userData.bid as string, p: [hit.point.x, -hit.point.z], wall: Math.abs(n.y) < 0.5, y: hit.point.y };
  }
  /** Ekran nuqtasidagi atrofdagi (OSM) bino — uchastka ichidagi ham, tashqaridagi ham */
  pickAnyContext(clientX: number, clientY: number): number | null {
    const inside = this.pickContextBuilding(clientX, clientY); if (inside != null) return inside;
    if (!this.ctx) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.rcam());
    const ms = ['binolar', 'tomlar'].map(n => this.ctx!.group.getObjectByName(n)).filter((o): o is THREE.Object3D => !!o);
    const hit = this.ray.intersectObjects(ms, false)[0]; if (!hit) return null;
    const p: XY = [hit.point.x, -hit.point.z];
    let best: number | null = null, bd = 1.2;
    for (const b of this.ctx.blds) {
      const ring = b.rings[0]; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const q of ring) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
      if (p[0] < x0 - 2 || p[0] > x1 + 2 || p[1] < y0 - 2 || p[1] > y1 + 2) continue;
      if (pointInRing(p, ring)) return b.id;
      for (let i = 0; i < ring.length; i++) { const d = segDist(p, ring[i], ring[(i + 1) % ring.length]); if (d < bd) { bd = d; best = b.id; } }
    }
    return best;
  }
  /** Mahalliy nuqta (x, y, balandlik) → ekran koordinatasi */
  toScreen(x: number, y: number, z: number): { x: number; y: number } {
    const v = new THREE.Vector3(x, z, -y).project(this.rcam()), r = this.renderer.domElement.getBoundingClientRect();
    return { x: (v.x + 1) / 2 * r.width + r.left, y: (1 - v.y) / 2 * r.height + r.top };
  }
  /** Siniq chiziq (yer ustida, m) ekranda, har `ora` metrda nuqta; perspektivada kamera orqasida qolgani tashlanadi (toScreen ularni teskari joyga qoʻyadi) */
  chiziqEkran(l: XY[], ora = 20): { x: number; y: number }[] {
    const c = this.rcam(), r = this.renderer.domElement.getBoundingClientRect(), pers = c instanceof THREE.PerspectiveCamera, v = new THREE.Vector3(), out: { x: number; y: number }[] = [];
    l.forEach((p, i) => {
      const a = l[i - 1] ?? p, n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / ora));
      for (let k = i ? 1 : n; k <= n; k++) {
        const x = a[0] + (p[0] - a[0]) * k / n, y = a[1] + (p[1] - a[1]) * k / n; v.set(x, this.H(x, y) + 0.4, -y).applyMatrix4(c.matrixWorldInverse); if (pers && v.z > -0.5) continue;
        v.applyMatrix4(c.projectionMatrix); out.push({ x: (v.x + 1) / 2 * r.width + r.left, y: (1 - v.y) / 2 * r.height + r.top });
      }
    });
    return out;
  }
  /** Fazodagi nuqtalar (x, y, balandlik) sahna oynasiga nisbatan pikselda; perspektivada kamera orqasida qolgani — null */
  nuqtaEkran(ps: [number, number, number][]): ({ x: number; y: number } | null)[] {
    const c = this.rcam(), r = this.renderer.domElement.getBoundingClientRect(), pers = c instanceof THREE.PerspectiveCamera, v = new THREE.Vector3();
    return ps.map(p => { v.set(p[0], p[2], -p[1]).applyMatrix4(c.matrixWorldInverse); if (pers && v.z > -0.5) return null; v.applyMatrix4(c.projectionMatrix); return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height }; });
  }
  /** Ramka bilan tanlash: ekran toʻrtburchagiga markazi tushgan loyiha va atrof binolari */
  pickInRect(doc: Project, x0: number, y0: number, x1: number, y1: number): { bids: string[]; cids: number[] } {
    const fr = frame(doc.origin), inR = (q: { x: number; y: number }) => q.x >= Math.min(x0, x1) && q.x <= Math.max(x0, x1) && q.y >= Math.min(y0, y1) && q.y <= Math.max(y0, y1);
    const cen = (ring: XY[]): XY => { let a = 0, b = 0; ring.forEach(p => { a += p[0]; b += p[1]; }); return [a / ring.length, b / ring.length]; };
    const bids = doc.buildings.filter(b => { const c = cen(b.footprint.map(fr.toLocal)); return inR(this.toScreen(c[0], c[1], this.H(c[0], c[1]) + (bLevels(doc.settings, b).z0 + bLevels(doc.settings, b).top) / 2)); }).map(b => b.id);
    const keep = new Set(doc.keep), ctx = [...(this.ctx?.blds ?? []), ...(this.ctx?.inSite ?? []).filter(b => keep.has(b.id) || !this.hideGone)];
    const cids = ctx.filter(b => { const c = cen(b.rings[0]); return inR(this.toScreen(c[0], c[1], this.H(c[0], c[1]) + b.h / 2)); }).map(b => b.id);
    return { bids, cids };
  }
  /** Koʻp tanlov belgisi: loyiha binolari — koʻk kontur, atrof binolari — koʻk shaffof hajm */
  private markG = new THREE.Group();
  private issueG = new THREE.Group();
  /**
   * Meʼyorga tushmagan joylar (31.10, egasi: «meʼyor qismida bandni bosganda sahnaning oʻzida koʻrsatsin»):
   * binolar — qizil shaffof hajm, halqalar — qizil chegara, nuqtalar — qizil doira, kesmalar — qizil masofa chizigʻi.
   * Kamera hammasini qamraydigan qilib suriladi. null — tozalash.
   */
  setIssues(doc: Project, w: { bids?: string[]; pts?: XY[]; rings?: XY[][]; segs?: [XY, XY][]; need?: { rings?: XY[][]; segs?: [XY, XY][]; labels?: { at: XY; text: string }[] } } | null, frameIt = true): void {
    disposeGroup(this.issueG); if (!this.issueG.parent) this.scene.add(this.issueG);
    if (!w) { this.invalidate(); return; }
    const fr = frame(doc.origin), RED = 0xd2453b, all: XY[] = [];
    const ids = new Set(w.bids ?? []);
    for (const b of doc.buildings) {
      if (!ids.has(b.id)) continue;
      const r = b.footprint.map(fr.toLocal), LV = bLevels(doc.settings, b), base = Math.min(...r.map(p => this.H(p[0], p[1]))) + LV.z0; all.push(...r);
      buildingMeshes([{ id: 0, rings: [r], h: LV.h + 0.6, kind: 'house' }], () => base - 0.3,
        new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.38, depthWrite: false }), new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }),
        new THREE.LineBasicMaterial({ color: RED })).forEach(o => { o.renderOrder = 41; this.issueG.add(o); });
    }
    for (const r of w.rings ?? []) { if (r.length < 3) continue; all.push(...r); const l = line(densify(r, 6, true), RED, 0.9, true, 42, this.H, false); this.issueG.add(l);
      const sh = new THREE.Shape(r.map(p => new THREE.Vector2(p[0], p[1]))), m = new THREE.Mesh(drape(new THREE.ShapeGeometry(sh), this.H, 0.5, this.ctx ? 8 : 1e9), new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 41; this.issueG.add(m); }
    for (const p of w.pts ?? []) { all.push(p); const c: XY[] = []; for (let i = 0; i < 20; i++) c.push([p[0] + Math.cos(i / 20 * Math.PI * 2) * 5, p[1] + Math.sin(i / 20 * Math.PI * 2) * 5]); this.issueG.add(line(c, RED, 1, true, 42, this.H, false)); }
    for (const [a, b] of w.segs ?? []) { all.push(a, b); this.issueG.add(line([a, b], RED, 1.2, false, 43, this.H, false)); }
    // 10-band (egasi, 22:49): meʼyor talab qiladigan holat — mos joy va kerakli masofa (yashil), «bor → kerak» yozuvlari
    const GRN = 0x2f8f5b, nd = w.need;
    for (const r of nd?.rings ?? []) { if (r.length < 3) continue; all.push(...r); const l = line(densify(r, 6, true), GRN, 0.9, true, 42, this.H, false); l.userData.need = 'ring'; this.issueG.add(l);
      const sh = new THREE.Shape(r.map(p => new THREE.Vector2(p[0], p[1]))), m = new THREE.Mesh(drape(new THREE.ShapeGeometry(sh), this.H, 0.45, this.ctx ? 8 : 1e9), new THREE.MeshBasicMaterial({ color: GRN, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 40; this.issueG.add(m); }
    // kesma — 0,8 m lik lenta (WebGL chizigʻi 1 px — daraxtlar orasida koʻrinmaydi) va uchida 5 m koʻndalang belgi
    const ribbon = (a: XY, b: XY, wd: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * wd / 2, ny = dx / L * wd / 2;
      const sh = new THREE.Shape([new THREE.Vector2(a[0] + nx, a[1] + ny), new THREE.Vector2(b[0] + nx, b[1] + ny), new THREE.Vector2(b[0] - nx, b[1] - ny), new THREE.Vector2(a[0] - nx, a[1] - ny)]);
      const m = new THREE.Mesh(drape(new THREE.ShapeGeometry(sh), this.H, 1.4, this.ctx ? 4 : 1e9), new THREE.MeshBasicMaterial({ color: GRN, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 44; return m; };
    for (const [a, b] of nd?.segs ?? []) { all.push(a, b); const m = ribbon(a, b, 0.8); m.userData.need = 'seg'; this.issueG.add(m);
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * 2.5, ny = dx / L * 2.5; this.issueG.add(ribbon([b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], 0.8)); }
    for (const t of nd?.labels ?? []) { const sp = labelSprite(t.text, true); sp.position.set(t.at[0], this.H(t.at[0], t.at[1]) + 1.2, -t.at[1]); sp.center.set(0.5, 0); (sp.material as THREE.SpriteMaterial).depthTest = false; sp.renderOrder = 45; sp.userData.needLbl = t.text; this.issueG.add(sp); }
    if (frameIt && all.length) this.frameRings([all]);
    this.invalidate();
  }
  /**
   * 11.12 (egasi «yahshi goya», maket «Obodonlashtirish smetasi»): smetada tanlangan obodonlashtirish guruhi — rejada rangli qatlam.
   * Yerdagi joy relyefga yopishadi, stilobat tomidagisi (z > 0) — tom sathida. Kamera surilmaydi. null — tozalash.
   */
  private focusG = new THREE.Group();
  setFocusAreas(list: { rings: XY[][]; z: number }[] | null, color = 0x0f8a7e): void {
    disposeGroup(this.focusG); if (!this.focusG.parent) this.scene.add(this.focusG);
    if (!list?.length) { this.invalidate(); return; }
    const fill = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
    for (const a of list) {
      const o = a.rings[0]; if (!o || o.length < 3) continue;
      const base = a.z > 0 ? Math.max(...o.map(p => this.H(p[0], p[1]))) + a.z : 0, Hf: HeightFn = a.z > 0 ? () => base : this.H;
      const sh = new THREE.Shape(o.map(p => new THREE.Vector2(p[0], p[1])));
      for (const r of a.rings.slice(1)) if (r.length >= 3) sh.holes.push(new THREE.Path(r.map(p => new THREE.Vector2(p[0], p[1]))));
      const m = new THREE.Mesh(drape(new THREE.ShapeGeometry(sh), Hf, 0.6, a.z > 0 || !this.ctx ? 1e9 : 8), fill); m.renderOrder = 39; m.userData.focus = 'fill'; this.focusG.add(m);
      const l = line(densify(o, 6, true), color, 0.7, true, 40, Hf, false); l.userData.focus = 'edge'; this.focusG.add(l);
    }
    this.invalidate();
  }
  /** 07.11 (c69): yongʻin yoʻlagi oʻtishlari — loyiha koʻchasigacha (landshaftda hisoblangan) va uchastka chegarasidagi ogʻizlardan
   *  atrofdagi (OSM) yoʻl qatnov qismigacha (shu yerda, chunki atrof yoʻllari faqat sahnada bor). Yetmagan ogʻizlar — `open`. */
  fireCross(doc: Project): { polys: XY[][]; curbs: [XY, XY][]; open: XY[] } {
    const out = { polys: [] as XY[][], curbs: [] as [XY, XY][], open: [] as XY[] };
    if (!doc.settings.yards) return out;
    const all = this.yardsOf(doc), ys = all.filter(y => y.fire?.mouths?.length && !y.z);
    if (!ys.length) return out;
    const roads = (this.ctx?.roads ?? []).filter(r => r.pts.length >= 2 && !/^(footway|path|steps|track|bridleway|corridor|cycleway|pedestrian)$/.test(r.cls));
    const key = { ys: all, roads };
    if (this.fireX && this.fireX.k.ys === all && this.fireX.k.roads.length === roads.length && this.fireX.k.roads.every((r, i) => r === roads[i])) return this.fireX.v;
    let carr: XY[][][] | null = null;
    for (const y of ys) {
      for (const c of y.fire!.cross ?? []) out.polys.push(c[0]);
      out.curbs.push(...(y.fire!.curbs ?? []));
      for (const m of y.fire!.mouths!) {
        if (m.t != null) continue;
        if (!m.site) { out.open.push(m.p); continue; }
        carr ??= roads.flatMap(r => corridor(r.pts, Math.max(2, r.w / 2)).map(p => p.map(q => q.slice(0, -1).map(v => [v[0], v[1]] as XY))));
        const t = reachCarriage(m, carr);
        if (t == null) { out.open.push(m.p); continue; }
        const c = crossing(m, t, undefined, { half: y.fire!.w / 2 }); out.polys.push(c.poly); out.curbs.push(c.curb);
      }
    }
    this.fireX = { k: key, v: out };
    return out;
  }
  private fireX: { k: { ys: unknown[]; roads: unknown[] }; v: { polys: XY[][]; curbs: [XY, XY][]; open: XY[] } } | null = null;
  setMarked(doc: Project, bids: string[], cids: number[], roads: { pts: XY[]; w: number }[] = []): void {
    disposeGroup(this.markG); if (!this.markG.parent) this.scene.add(this.markG);
    const fr = frame(doc.origin), cs = new Set(cids);
    for (const b of doc.buildings) {
      if (!bids.includes(b.id)) continue;
      const r = b.footprint.map(fr.toLocal), LV = bLevels(doc.settings, b), base = Math.min(...r.map(p => this.H(p[0], p[1]))) + LV.z0;
      const objs = buildingMeshes([{ id: 0, rings: [r], h: LV.h + 0.4, kind: 'house' }], () => base - 0.2,
        new THREE.MeshBasicMaterial({ color: 0x2a6fb0, transparent: true, opacity: 0.28, depthWrite: false }), new THREE.MeshBasicMaterial({ color: 0x2a6fb0, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
        new THREE.LineBasicMaterial({ color: 0x2a6fb0 }));
      objs.forEach(o => { o.renderOrder = 40; this.markG.add(o); });
    }
    const list = [...(this.ctx?.blds ?? []), ...(this.ctx?.inSite ?? [])].filter(b => cs.has(b.id));
    if (list.length) buildingMeshes(list.map(b => ({ ...b, h: b.h + 0.3 })), this.H,
      new THREE.MeshBasicMaterial({ color: 0x2a6fb0, transparent: true, opacity: 0.35, depthWrite: false }), new THREE.MeshBasicMaterial({ color: 0x2a6fb0, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }),
      new THREE.LineBasicMaterial({ color: 0x2a6fb0 })).forEach(o => { o.renderOrder = 40; this.markG.add(o); });
    // tanlangan atrof yoʻllari: kengligi boʻyicha koʻk tasma (relyefga yotqizilgan)
    if (roads.length) {
      const v: number[] = [];
      for (const r of roads) {
        const pts = densify(r.pts, 8), hw = Math.max(1.5, r.w / 2 + 0.6);
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L * hw, ny = (b[0] - a[0]) / L * hw;
          const q = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]].map(([x, y]) => [x, this.H(x, y) + 0.6, -y]);
          for (const k of [0, 1, 2, 0, 2, 3]) v.push(...q[k]);
        }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x2a6fb0, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 40; this.markG.add(m);
    }
    this.invalidate();
  }
  /** Fon xaritasi (atrof yuklanmaganda): tikilgan plitkalar yer tekisligida */
  private baseMap: { mesh: THREE.Mesh; blob: Blob | null } | null = null;
  /** img — 2D kanvas (jonli vektor xarita) yoki tasvir (zaxira plitkalar); bg — atrofdagi yer rangi */
  async setBaseMap(img: { canvas?: HTMLCanvasElement; image?: Blob; nw: LngLat; se: LngLat; bg?: string } | null, origin: LngLat): Promise<void> {
    if (img && img.image && this.baseMap?.blob === img.image) return;
    const old = this.baseMap;
    if (!img) {
      if (old) { this.scene.remove(old.mesh); old.mesh.geometry.dispose(); const m = old.mesh.material as THREE.MeshBasicMaterial; m.map?.dispose(); m.dispose(); this.baseMap = null; this.syncBaseVis(); }
      (this.ground.material as THREE.MeshLambertMaterial).color.setHex(this.groundHex());
      this.grid.forEach(g => g.visible = !this.ctx); this.invalidate(); return;
    }
    let t: THREE.Texture;
    if (img.canvas) t = new THREE.CanvasTexture(img.canvas);
    else { const url = URL.createObjectURL(img.image!); try { t = await new THREE.TextureLoader().loadAsync(url); } finally { URL.revokeObjectURL(url); } }
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const fr = frame(origin), a = fr.toLocal(img.nw), c = fr.toLocal(img.se);
    // tasvir Merkator proyeksiyasida (MapLibre / Esri plitkalari), mahalliy tekislik — kenglik boʻyicha chiziqli: v koordinatasi Merkator boʻyicha (katta koʻlamda ham siljimaydi)
    const g = new THREE.PlaneGeometry(c[0] - a[0], a[1] - c[1], 1, 48);
    { const mer = (lat: number) => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), sN = img.nw[1], sS = img.se[1], m0 = mer(sS), m1 = mer(sN), hh = a[1] - c[1];
      const pos = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) { const lat = sS + (pos.getY(i) / hh + 0.5) * (sN - sS); uv.setY(i, (mer(lat) - m0) / (m1 - m0)); }
      uv.needsUpdate = true; }
    // atrof yuklangan boʻlsa — relyef ostida (atrofdan tashqarida koʻrinadi, ichida yer qoplaydi)
    g.rotateX(-Math.PI / 2); g.translate((a[0] + c[0]) / 2, this.ctx ? this.ground.position.y + 0.1 : 0.02, -(a[1] + c[1]) / 2);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); mesh.renderOrder = this.ctx ? -1 : 1; mesh.name = 'fon-xarita';
    withSiteFog(mesh.material, this.fogU);   // 09.12 (egasi): fon xaritasi ham uzoqlashgan sari tumanga singadi
    this.scene.add(mesh); this.baseMap = { mesh, blob: img.image ?? null };
    if (old) { this.scene.remove(old.mesh); old.mesh.geometry.dispose(); const m = old.mesh.material as THREE.MeshBasicMaterial; m.map?.dispose(); m.dispose(); }
    if (img.bg && !this.lk) (this.ground.material as THREE.MeshLambertMaterial).color.set(img.bg);   // uslubda yer — uslub rangida (fon xaritasi rangi emas)
    this.syncBaseVis();
    this.grid.forEach(gr => gr.visible = false); this.invalidate();
  }
  get hasBaseMap(): boolean { return !!this.baseMap; }
  /** 09.12 (egasi: «yuklangan hudud chegarasi, orasida tagida xarita koʻrinib qolyapti»): atrof yuklangan va yangi uslub boʻlsa —
   *  fon xaritasi chizilmaydi, atrofdan tashqari — faqat uslub foni (tuman). Atrof yuklanmagan boʻlsa xarita joy topish uchun qoladi. */
  private syncBaseVis(): void {
    const F = this.lk?.fine, m = this.baseMap?.mesh, y = F && this.lastDoc?.site ? -PLATE : 0;
    if (m) { m.visible = !(this.lk && this.ctx); m.position.y = this.ctx ? 0 : y; paleMap(m.material as THREE.Material, !!F, this.fogU.sfgC); }
    // 22.12 (Nozik): atrof yuklanmaganda yer hudud varagʻi ostiga tushadi (qirrasi koʻrinsin); xarita ham boʻlmasa — yer chizilmaydi, faqat qogʻoz foni
    if (!this.ctx) this.ground.position.y = y;
    this.ground.visible = !F || !!this.ctx || !!m;
  }
  /** Yaqin koʻrinish uchun tiniq sunʼiy yoʻldosh qatlami (z ≤ 19): relyef ustiga yopishtirilgan toʻrtburchak */
  private satLayer: { mesh: THREE.Mesh } | null = null;
  setSatLayer(img: { canvas: HTMLCanvasElement; nw: LngLat; se: LngLat } | null, origin: LngLat): void {
    const old = this.satLayer; this.satLayer = null;
    const drop = () => { if (old) { this.scene.remove(old.mesh); old.mesh.geometry.dispose(); const m = old.mesh.material as THREE.MeshLambertMaterial; m.map?.dispose(); m.dispose(); } };
    if (!img) { drop(); this.invalidate(); return; }
    const t = new THREE.CanvasTexture(img.canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const fr = frame(origin), a = fr.toLocal(img.nw), c = fr.toLocal(img.se), w = c[0] - a[0], hh = a[1] - c[1];
    const g = new THREE.PlaneGeometry(w, hh, 48, 48);
    const mer = (lat: number) => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), sN = img.nw[1], sS = img.se[1], m0 = mer(sS), m1 = mer(sN);
    const pos = g.attributes.position, uv = g.attributes.uv, cx = (a[0] + c[0]) / 2, cy = (a[1] + c[1]) / 2;
    for (let i = 0; i < pos.count; i++) {
      const lat = sS + (pos.getY(i) / hh + 0.5) * (sN - sS); uv.setY(i, (mer(lat) - m0) / (m1 - m0));
      const x = cx + pos.getX(i), y = cy + pos.getY(i); pos.setXYZ(i, x, this.H(x, y) + 0.06, -y);
    }
    uv.needsUpdate = true; g.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    mat.onBeforeCompile = satTint;
    const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = 1; mesh.name = 'tiniq-tasvir'; mesh.receiveShadow = true; withSiteFog(mat, this.fogU);
    this.scene.add(mesh); this.satLayer = { mesh }; drop(); this.invalidate();
  }
  get hasSatLayer(): boolean { return !!this.satLayer; }
  /** Koʻrinayotgan yer: markaz (mahalliy XY) va yarim oʻlcham (m) — fon xaritasini chizish uchun */
  viewExtent(): { c: XY; r: number } {
    const t = this.ctl.target, w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    let half: number;
    if (this.cam === this.ortho) { const s = ((this.ortho.userData.s as number) || 200) / (this.ortho.zoom || 1); half = s * Math.max(1, w / h); if (this.mode !== 'plan') half *= 1.6; }
    else half = this.cam.position.distanceTo(t) * Math.tan(THREE.MathUtils.degToRad(this.persp.fov / 2)) * Math.max(1, w / h) * 2.2;
    return { c: [t.x, -t.z], r: half * 1.08 };
  }
  /** Kamera boshqaruvini vaqtincha oʻchirish (sudrash paytida) */
  setOrbit(on: boolean): void { this.ctl.enabled = on; }

  /** Ekranda nuqtalar orasidagi piksel masofasi (chizishda yopish uchun) */
  screenDist(a: XY, clientX: number, clientY: number): number {
    const v = new THREE.Vector3(a[0], 0, -a[1]).project(this.rcam()), r = this.renderer.domElement.getBoundingClientRect();
    return Math.hypot((v.x + 1) / 2 * r.width + r.left - clientX, (1 - v.y) / 2 * r.height + r.top - clientY);
  }

  /** tanlangan binoning tanlangan qavati (1 dan) — muharrirda */
  selFloor: number | null = null;
  setSelFloor(f: number | null): void {
    this.selFloor = f; const d = this.lastDoc; if (!d) return;
    if (this.bctx?.doc === d && this.selected) this.rebuildBuildings(new Set([this.selected])); else this.update(d);
  }

  /**
   * Quyosh himoyasi: naveslar (gorizontal), lamellar (vertikal) yoki panjara — 90–290° ga qaragan fasadlarda (SanQvaN 0102-25, 16-band).
   * avto: janub (135–225°) — naves, sharq va gʻarb — vertikal lamellar.
   */
  private shading(kind: Shade, tiers: TierPart[], nr: number, Z: (f: number) => number, _fh: number, shared: (ti: number, k: number) => boolean, color: number): void {
    const M: THREE.Matrix4[] = [], q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), lattice: number[] = [], luv: number[] = [];
    const box = (cx: number, cy: number, z: number, ang: number, sx: number, sy: number, sz: number) => { q.setFromAxisAngle(Y, ang); M.push(new THREE.Matrix4().compose(new THREE.Vector3(cx, z, -cy), q, new THREE.Vector3(sx, sy, sz))); };
    tiers.forEach((t, ti) => {
      const f0 = Math.max(t.f0, nr), f1 = t.f1; if (f1 <= f0) return;
      const ring = t.ring, n = ring.length, ccw = signedArea(ring) > 0;
      for (let k = 0; k < n; k++) {
        if (shared(ti, k)) continue;
        const a = ring[k], b = ring[(k + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 3) continue;
        const ux = dx / L, uy = dy / L, ox = ccw ? uy : -uy, oy = ccw ? -ux : ux;   // tashqi normal
        const az = ((Math.atan2(ox, oy) * 180 / Math.PI) + 360) % 360, ang = Math.atan2(dy, dx);
        let k2: 'gorizontal' | 'vertikal' | 'panjara' | null = kind === 'avto' ? (az >= 135 && az <= 225 ? 'gorizontal' : (az >= 60 && az < 135) || (az > 225 && az <= 300) ? 'vertikal' : null) : az >= 90 && az <= 290 ? kind : null;
        if (!k2) continue;
        if (k2 === 'gorizontal') for (let f = f0; f < f1; f++) { const d = 0.7; box(a[0] + dx / 2 + ox * d / 2, a[1] + dy / 2 + oy * d / 2, Z(f + 1) - 0.45, ang, L - 0.3, 0.08, d); }
        if (k2 === 'vertikal') { const d = 0.55, h = Z(f1) - Z(f0), z = Z(f0) + h / 2; for (let s = 0.9; s < L - 0.5; s += 1.65) box(a[0] + ux * s + ox * d / 2, a[1] + uy * s + oy * d / 2, z, ang, 0.08, h, d); }
        if (k2 === 'panjara') {
          const o = 0.35, z0 = Z(f0), z1 = Z(f1), P = (p: XY): XY => [p[0] + ox * o, p[1] + oy * o], A2 = P(a), B2 = P(b);
          lattice.push(A2[0], z0, -A2[1], B2[0], z0, -B2[1], B2[0], z1, -B2[1], A2[0], z0, -A2[1], B2[0], z1, -B2[1], A2[0], z1, -A2[1]);
          const u = L / 1.2, w = (z1 - z0) / 1.2; luv.push(0, 0, u, 0, u, w, 0, 0, u, w, 0, w);
        }
      }
    });
    if (M.length) {
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color }), M.length);
      M.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.receiveShadow = true; this.world.add(im);
    }
    if (lattice.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lattice, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(luv, 2)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: latticeTex(), alphaTest: 0.5, side: THREE.DoubleSide, color })); m.castShadow = true; this.world.add(m);
    }
  }

  /** geometrik fasad yoqilgan (Kamera/uslub oynasidan oʻchirish mumkin — kuchsiz kompyuterlar uchun) */
  detail = true;
  setDetail(on: boolean): void { if (on === this.detail) return; this.detail = on; if (this.lastDoc) this.update(this.lastDoc); }
  /** Geometrik fasad keshi: tayyor BufferGeometry (Float32), oxirgi ishlatilganlar saqlanadi (LRU) */
  private facCache = new Map<string, { res: GeoSet; shop: GeoSet; lo?: GeoSet }>();
  private static FAC_CACHE = 40;
  /** Fasad qatlamlari materiallari — rang/material boʻyicha umumiy (har bino uchun yangisi yaratilmaydi) */
  private facMats = new Map<string, THREE.Material>();
  private facMat(key: string, make: () => THREE.Material): THREE.Material {
    let m = this.facMats.get(key); if (!m) { m = make(); m.userData.cache = true; this.facMats.set(key, m); } return m;
  }
  /**
   * LOD: geometrik fasad (derazalar, romlar, balkonlar) faqat kamera atrofidagi binolarga quriladi — bitta 12 qavatli
   * seksiya ~150 ming uchburchak; qolganlari deraza teksturasi bilan. Koʻrinish yarim kengligi LOD_VIEW m dan katta boʻlsa — hammasi teksturada.
   */
  private static LOD_VIEW = 320;
  private static LOD_TRIS = 1_200_000;
  private detIds = new Set<string>();
  /**
   * 18.11 (T2b): hovlilar (core/landscape) — faqat binolar / avtoturargohlar / sozlama oʻzgargan boʻlsa (uchastka, koʻchalar, zonalar,
   * parsellar, markaz oʻsha), Web Worker da hisoblanadi, shu orada avvalgi hovlilar koʻrinadi; natija kelgach — qayta chiziladi.
   * Boshqa hollarda (birinchi marta, uchastka yoki koʻcha oʻzgardi, worker yoʻq) — darhol, avvalgidek
   */
  private land: { doc: Project; v: Yard[] } | null = null;
  private landW: Worker | null | undefined;
  private landBusy = false;
  private landNext: Project | null = null;
  yardsOf(doc: Project): Yard[] {
    const hit = landscapeCached(doc); if (hit) { this.land = { doc, v: hit }; return hit; }
    const o = this.land?.doc, same = !!o && o.site === doc.site && o.streets === doc.streets && o.zones === doc.zones && o.parcels === doc.parcels && o.origin === doc.origin && o.limits === doc.limits && o.keepRings === doc.keepRings;
    if (same && this.landWorker()) { this.landAsk(doc); return this.land!.v; }
    const v = landscape(doc); this.land = { doc, v }; return v;
  }
  private landWorker(): Worker | null {
    if (this.landW !== undefined) return this.landW;
    try {
      const w = new Worker(new URL('../workers/landscape.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ id: number; v?: Yard[]; error?: string }>) => {
        const d = this.landSent; this.landBusy = false;
        if (d && e.data.v) { primeLandscape(d, e.data.v); this.land = { doc: d, v: e.data.v }; }
        const n = this.landNext; this.landNext = null;
        if (n && n !== d) this.landAsk(n);
        else if (d && this.lastDoc === d) this.refreshYards(d);   // hovlilar tayyor — faqat hovlilar qatlami qayta chiziladi (natija keshda, worker chaqirilmaydi)
      };
      w.onerror = () => { this.landW = null; this.landBusy = false; if (this.lastDoc) this.update(this.lastDoc); };
      this.landW = w;
    } catch { this.landW = null; }
    return this.landW;
  }
  private landSent: Project | null = null;
  private landAsk(doc: Project): void {
    if (this.landBusy) { this.landNext = doc; return; }
    this.landBusy = true; this.landSent = doc; this.landW!.postMessage({ id: 1, doc });
  }
  /** 18.11 (T2b): hovlilar qatlami keshi — kalit va obyektlar (update ichida qayta ishlatiladi) */
  private yardC: { k: unknown[]; objs: THREE.Object3D[]; yj: string[] } | null = null;
  /**
   * 09.12: hovli boʻlaklari geometriyasi memosi — hovli (JSON) va sath oʻzgarmasa uchburchaklash (earcut) va yongʻin yoʻli konturlari
   * qayta hisoblanmaydi: worker qaytganda 183 binoli loyihada odatda bitta daha hovlisi oʻzgaradi, qolgani tayyor
   */
  private yardMemo: { H: HeightFn; ctx: boolean; plan: unknown; site: unknown; m: Map<string, YardMemo> } | null = null;
  /**
   * 09.12 (egasi: «sahna juda ogʻir»): bino obyektlari keshi — bitta bino tahririda 183 bino qayta qurilardi (~120 ms + GPU ga qayta yuklash).
   * Endi kalit (bino obyekti, sozlamalar, uslub, tanlov, LOD, qoʻshni choklar/tomlar) oʻzgarmagan bino obyektlari sahnada qoladi
   */
  private bCache = new Map<string, { k: unknown[]; objs: THREE.Object3D[] }>();
  private hfPrev: XY[][] | null = null;
  private hfVer = 0;
  private static sameKey(a: unknown[], b: unknown[]): boolean { return a.length === b.length && a.every((x, i) => x === b[i]); }
  /** obyektlarni sahnadan tez ajratish (world.remove har biriga indexOf — 4 000 bolada sekin) */
  private detach(objs: Iterable<THREE.Object3D>): void {
    const s = new Set(objs); if (!s.size) return;
    this.world.children = this.world.children.filter(o => !s.has(o)); for (const o of s) o.parent = null;
  }
  /** bino kaliti — umumiy qism (sozlamalar, relyef, uslub, rejimlar) */
  private bKeyG(doc: Project, B: BCtx): unknown[] {
    return [doc.settings, this.H, !!this.ctx, this.style, this.paint, this.lk, this.facade, this.detail, this.album, this.gsc, this.liteOn, this.fineMat, this.aptView, this.isoLocal ? JSON.stringify(this.isoLocal) : '', B.focus, B.aniso, B.fh];
  }
  /**
   * bino kaliti — shu binoga xos qism: bino obyekti, tanlov, LOD (va atrofdagi prizmalar), qoʻshni choklar, yaxlit tom, tom ustqurmalari
   * (10.12: ustqurmalar — massiv oʻzi emas, mazmuni boʻyicha: har hisobdan keyin setRoofBoxes yangi massiv beradi), past uylar izi
   */
  private bKey1(b: Project['buildings'][number], B: BCtx, G: unknown[], p3: { s: string | null }): unknown[] {
    const sel = b.id === this.selected, det = this.detIds.has(b.id), si = B.smOf.get(b.id), gr = B.GR.get(b.id), rb = B.RB.get(b.id);
    return [...G, b, sel, sel ? this.selFloor : null, det, det ? (p3.s ??= JSON.stringify(B.P3)) : null, si != null ? JSON.stringify(B.SM[si]) : null, gr ? JSON.stringify(gr) : null, rb ? rbSig(rb) : null, isHouseB(b) ? this.hfVer : null, withPN(projNorm(B.doc), () => blankEnds(B.doc, b.id)).join(), this.lk?.fine ? JSON.stringify(this.fineNear(B, B.doc.buildings.indexOf(b))?.near) : null];   // 22.12: qoʻshni surilsa yoki atrof yuklansa ham fasad yangilanadi
  }
  private bKeys(doc: Project, B: BCtx): { keys: unknown[][]; hit: Map<string, { k: unknown[]; objs: THREE.Object3D[] }> } {
    const hf = doc.buildings.filter(isHouseB).map(b => b.footprint);   // past uylar detallari qoʻshni uylar iziga bogʻliq
    if (!(this.hfPrev && hf.length === this.hfPrev.length && hf.every((x, i) => x === this.hfPrev![i]))) this.hfVer++;
    this.hfPrev = hf;
    const G = this.bKeyG(doc, B), p3 = { s: null as string | null };
    const keys: unknown[][] = [], hit = new Map<string, { k: unknown[]; objs: THREE.Object3D[] }>(), keep: THREE.Object3D[] = [], ids = new Set<string>();
    doc.buildings.forEach(b => {
      ids.add(b.id);
      const k = this.bKey1(b, B, G, p3);
      keys.push(k);
      const c = this.bCache.get(b.id);
      if (c && Scene3D.sameKey(c.k, k)) { hit.set(b.id, c); keep.push(...c.objs); for (const o of c.objs) this.reused.add(o); } else this.bCache.delete(b.id);
    });
    for (const id of [...this.bCache.keys()]) if (!ids.has(id)) this.bCache.delete(id);
    this.detach(keep);
    return { keys, hit };
  }
  private lodKey = '';
  private lodT = 0;
  private lodSoon(): void { clearTimeout(this.lodT); this.lodT = window.setTimeout(() => { this.applyLite(); this.refreshLod(); }, 250); }
  /**
   * 04.11 (egasi: sahnani yengillashtirish, B): «Sodda» rejim — koʻrinish yarim kengligi LITE_VIEW m dan katta boʻlsa
   * derazalar teksturasi va geometrik fasad oʻchadi, daraxtlar tanasiz va soyasiz; yaqinlashganda qaytadi.
   * «Toʻliq» — doim toʻliq. Albom, hisobot va sahna rasmi doim toʻliq (forceFull).
   */
  static LITE_VIEW = 150;
  lite: 'sodda' | 'toliq' = 'sodda';
  private liteOn = false;
  private forceFull = false;
  /** sahna (yoki binolar qismi) qayta qurilgach — keyingi kadrda «Sodda» holati daraxt va materiallarga qayta qoʻllanadi */
  private liteDirty = false;
  onLite?: (on: boolean) => void;
  setLite(m: 'sodda' | 'toliq'): void { this.lite = m; this.applyLite(true); this.refreshLod(); this.syncShadowSize(); }
  /**
   * 18.11 (T3, egasi: noutbukda taqdimotda qotdi): sifat qurilmaga va rejimga moslashadi.
   * LOW — telefon / planshet (sensorli, kichik ekran) yoki ≤ 4 GB xotira: piksel zichligi ≤ 1,5, soya xaritasi 1024².
   * Soya xaritasi: «Toʻliq» — 4096², «Sodda» — 2048² (atrof bilan ~0,3 m/px — loyiha masshtabi uchun yetarli; 4 baravar kam xotira va chizish).
   * Kamera harakatlanayotganda piksel zichligi 1 ga tushadi, toʻxtagach 250 ms da qaytadi. Harakat paytida kadrlar sekin
   * (mediana > 55 ms, ≥ 24 kadr) va «Toʻliq» boʻlsa — onSlow (muharrir «Sodda»ga oʻtkazadi, bir marta)
   */
  static LOW = LOW_END;
  private basePR(): number { return Math.min(Scene3D.LOW ? 1.5 : 2, window.devicePixelRatio || 1); }
  private shadowSize(): number { const full = this.forceFull || this.lite === 'toliq'; return Scene3D.LOW ? (full ? 2048 : 1024) : full ? 4096 : 2048; }   // rasm, albom, hisobot (forceFull) — doim toʻliq
  private syncShadowSize(): void {
    const n = this.shadowSize(); if (this.sun.shadow.mapSize.x === n) return;
    this.sun.shadow.mapSize.setScalar(n); this.sun.shadow.map?.dispose(); (this.sun.shadow as { map: unknown }).map = null; this.renderer.shadowMap.needsUpdate = true; this.invalidate(true);
  }
  onSlow?: () => void;
  private movT = 0;
  private moveOn = false;
  private frames: number[] = [];
  private slowSent = false;
  private onCtl(): void {
    this.invalidate(false); this.onView?.(); this.lodSoon();
    this.moveOn = true;
    if (this.renderer.getPixelRatio() > 1) { this.renderer.setPixelRatio(1); this.resize(false); }
    clearTimeout(this.movT);
    this.movT = window.setTimeout(() => { this.moveOn = false; this.frames = []; const pr = this.basePR(); if (this.renderer.getPixelRatio() !== pr) { this.renderer.setPixelRatio(pr); this.resize(false); } }, 250);
  }
  private noteFrame(): void {
    if (!this.moveOn || this.slowSent) return;
    const t = performance.now(), F = this.frames; F.push(t);
    if (F.length < 25) return;
    const d = F.slice(1).map((x, i) => x - F[i]).filter(x => x < 300).sort((a, b) => a - b); this.frames = [t];
    if (d.length >= 24 && d[d.length >> 1] > 55 && this.lite === 'toliq') { this.slowSent = true; this.onSlow?.(); }
  }
  /** 04.11 (egasi): «Fasad va tom» qadamida — materiallar va fasad ranglari uzoqdan ham koʻrinsin: «Sodda» shu qadamda ishlamaydi */
  private liteOff = false;
  setLiteOff(on: boolean): void {
    if (on === this.liteOff) return; this.liteOff = on; this.applyLite(true);
    if (!this.lk?.fine || !this.lastDoc || this.bctx?.doc !== this.lastDoc) return this.refreshLod();
    const redo = new Set(this.lastDoc.buildings.map(b => b.id)); this.syncLod(this.lastDoc, redo); this.rebuildBuildings(redo); if (!this.aptView) this.fineNums(this.lastDoc, this.bctx);
  }
  /** 22.12: Nozik «Fasad va tom» qadamida — oʻsha oq chizma, lekin loyiha binolari material rangida, deraza, balkon va quyoshdan himoya haqiqiy shaklda */
  private get fineMat(): boolean { return this.liteOff && !!this.lk?.fine; }
  private liteWanted(r = this.viewExtent().r): boolean { return this.lite === 'sodda' && !this.forceFull && !this.liteOff && r > Scene3D.LITE_VIEW; }
  /** «Sodda» holatini sahnaga qoʻllaydi (qayta qurmasdan: material va koʻrinish); force — joriy holat bilan bir xil boʻlsa ham */
  /** 22.11: atrof (OSM) daraxtlari — juda uzoqdan (koʻrinish yarim kengligi > CTX_TREE_FAR m) asl toj kam uchburchakli */
  static CTX_TREE_FAR = 300;
  private syncCtxTreeLod(): void {
    if (!this.ctx) return;
    const r = this.viewExtent().r, lv = !this.liteWanted(r) ? 0 : r > Scene3D.CTX_TREE_FAR ? 2 : 1;
    if (this.ctx.setTreeLod(lv)) this.invalidate(true);
  }
  /** 22.11: loyiha (asl uslub) daraxtlari ham juda uzoqdan kam uchburchakli toj — atrof daraxtlari bilan bir xil chegara */
  private syncWorldTreeLod(): void {
    const r = this.viewExtent().r, far = this.liteWanted(r) && r > Scene3D.CTX_TREE_FAR; let ch = false;
    this.world.traverse(o => { const full = o.userData.fullGeo as THREE.BufferGeometry | undefined; if (!full) return;
      const m = o as THREE.Mesh, geo = far ? LOW_CROWN : full; if (m.geometry !== geo) { m.geometry = geo; ch = true; } });
    if (ch) this.invalidate(true);
  }
  applyLite(force = false): void {
    this.syncCtxTreeLod(); this.syncWorldTreeLod();
    const on = this.liteWanted();
    if (on === this.liteOn && !force) return;
    this.liteOn = on;
    this.world.traverse(o => {
      const m = (o as THREE.Mesh).material;
      if (m) for (const x of Array.isArray(m) ? m : [m]) { const wm = x.userData?.winMap as THREE.Texture | undefined; if (wm && ((x as THREE.MeshLambertMaterial).map !== (on ? null : wm))) { (x as THREE.MeshLambertMaterial).map = on ? null : wm; x.needsUpdate = true; } }
      if (o.userData.tree === 'trunk') o.visible = !on || !!o.userData.fineInk;
      else if (o.userData.tree === 'crown' && !o.userData.fine) o.castShadow = !on;   // Nozik toji 2 uchburchak — soyasi uzoqdan ham qoladi
    });
    this.onLite?.(on); this.invalidate();
  }
  /** Kamera oʻzgargach: geometrik fasadli binolar toʻplami oʻzgargan boʻlsa — sahna qayta quriladi */
  refreshLod(): void {
    const d = this.lastDoc; if (!d) return;
    const ids = this.pickLod(d), k = [...ids].sort().join('|');
    if (k === this.lodKey) return;
    if (this.bctx?.doc !== d) { this.update(d); return; }
    const redo = new Set<string>(); this.syncLod(d, redo); this.rebuildBuildings(redo);
  }
  private facadeSpec(b: Project['buildings'][number]): WinSpec | null { return b.win ? winDef(b.win) : this.facade !== 'yoq' ? { id: this.facade, ...FACADE[this.facade] } : null; }
  private facadeEligible(b: Project['buildings'][number]): boolean {
    return this.style !== 'funksiya' && (this.detail || !!b.winPat || !!b.balPat) && !!this.facadeSpec(b) && !(b.gen && (b.gen.kind === 'uy' || b.gen.kind === 'taunhaus')) && b.use !== 'ofis' && b.use !== 'mehmonxona' && !b.hall;   // ombor zali — derazasiz
  }
  private pickLod(doc: Project): Set<string> {
    if (this.taq) return new Set();   // taqdimot modeli yengil: derazalar teksturada
    const out = new Set<string>(); if (this.selected) out.add(this.selected);
    if (this.aptView) return new Set();   // kvartiralar koʻrinishida fasad yoʻq
    if (this.lk?.simple && !this.fineMat) return new Set();   // 22.12: sodda hajmli uslubda geometrik fasad yoʻq — kamera siljiganda bino bekorga qayta qurilmasin
    if (this.shotWin) return new Set();   // albom surati — hamma binoda bir xil deraza (setShotStyle)
    const { c, r } = this.viewExtent(); if (r > Scene3D.LOD_VIEW || this.liteWanted(r)) return out;
    const fr = frame(doc.origin);
    const cand = doc.buildings.filter(b => this.facadeEligible(b) && (!this.isoLocal || this.inIso(b.footprint.map(fr.toLocal)))).map(b => {
      const ring = b.footprint.map(fr.toLocal), ct = centroid(ring); let per = 0;
      ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; per += Math.hypot(q[0] - p[0], q[1] - p[1]); });
      return { id: b.id, d: Math.hypot(ct[0] - c[0], ct[1] - c[1]), t: per / 3.3 * b.floors * 300 };
    }).filter(x => x.d < r * 1.1).sort((a, b) => a.d - b.d);
    let sum = 0; for (const x of cand) { if (sum + x.t > Scene3D.LOD_TRIS && out.size) break; sum += x.t; out.add(x.id); }
    return out;
  }
  /** Geometrik fasadli binolar soni (tekshiruv va testlar uchun) */
  get detailCount(): number { return this.detIds.size; }
  /** 22.12: shu binoning oynasiz torets qirralari (core/ends.ts — joriy hujjatdan jonli) */
  private blankOf(b: Project['buildings'][number]): Set<number> { const d = this.bctx?.doc ?? this.lastDoc; return new Set(d ? withPN(projNorm(d), () => blankEnds(d, b.id)) : []); }
  private facadeGeo(b: Project['buildings'][number], tiers: TierPart[], nr: number, Z: (f: number) => number, fh: number, shared: (ti: number, k: number) => boolean, spec: WinSpec, parking: boolean, baseC: number, topC: number, P3: Prism3[], blank: (ti: number, k: number) => boolean = () => false): void {
    const resP: PartIn[] = [], shopP: PartIn[] = [], loP: PartIn[] = [];
    // 08.12: pastki qavatlar (asos) — oʻz materiali bilan alohida toʻplam (vitrina va turar qavatlar ham)
    const nb = baseFloors(b), bm = nb ? b.base!.mat : null;
    const covAll = tiers.map(t => edgeCover({ ring: t.ring, base: Z(t.f0), top: Z(t.f1) }, P3));
    const karniz = !!b.eave && shapeOf(b.roof) !== 'tekis', capOf = (f1: number) => !(karniz && f1 >= b.floors - roofFloors(b));   // 23.12: karnizli qiya tom ostida devor tepasidagi tasma chizilmaydi
    tiers.forEach((t, ti) => {
      const skip = (k: number) => shared(ti, k), cover = (k: number) => covAll[ti][k];
      const shopOf = (f0: number, f1: number): PartIn => ({ ring: t.ring, z0: Z(f0), floors: f1 - f0, fh: (Z(f1) - Z(f0)) / Math.max(1, f1 - f0), kind: 'shop', spec, bal: null, skip, cover, floor0: f0, bands: false });
      const resOf = (f0: number, f1: number, m: string | null | undefined): PartIn => ({ ring: t.ring, z0: Z(f0), floors: f1 - f0, fh, kind: 'res', spec, bal: b.bal ?? null, skip, cover, floor0: f0, bands: m !== 'shisha' && m !== 'metall', pat: b.winPat, bpat: b.balPat, seed: strSeed(b.id), topF: b.floors, blank: (k: number) => blank(ti, k), look: b.endLook, cap: capOf(f1) });
      if (t.f0 < nr && !parking) { const e = Math.min(t.f1, nr), m = Math.min(e, Math.max(t.f0, nb)); if (m > t.f0) loP.push(shopOf(t.f0, m)); if (e > m) shopP.push(shopOf(m, e)); }
      if (t.f1 > nr) { const f0 = Math.max(t.f0, nr), m = Math.min(t.f1, Math.max(f0, nb)); if (m > f0) loP.push(resOf(f0, m, bm)); if (t.f1 > m) resP.push(resOf(m, t.f1, b.mat)); }
    });
    const key = JSON.stringify([karniz, resP.map(p => [p.ring, p.z0, p.floors, p.ring.map((_, k) => [p.skip(k), p.cover?.(k), p.blank?.(k)])]), shopP.map(p => [p.ring, p.z0, p.floors]), loP.map(p => [p.kind, p.ring, p.z0, p.floors, p.ring.map((_, k) => [p.skip(k), p.cover?.(k), p.blank?.(k)])]), fh, spec, b.bal, b.mat, bm, b.endLook, b.winPat, b.balPat, b.winPat === 'tasodifiy' || b.balPat === 'tasodifiy' ? b.id : '']);
    let G = this.facCache.get(key);
    if (G) this.facCache.delete(key);   // LRU: oxiriga oʻtkaziladi
    else {
      G = { res: toGeoSet(buildFacade(resP, emptyGeo())), shop: toGeoSet(buildFacade(shopP, emptyGeo())), ...(loP.length ? { lo: toGeoSet(buildFacade(loP, emptyGeo())) } : {}) };
      while (this.facCache.size >= Scene3D.FAC_CACHE) { const [k0, old] = this.facCache.entries().next().value!; this.facCache.delete(k0); disposeGeoSet(old.res); disposeGeoSet(old.shop); if (old.lo) disposeGeoSet(old.lo); }
    }
    this.facCache.set(key, G);
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const MAT_C = (id?: string) => id ? MATS.find(m => m.id === id)?.color : undefined;
    const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...o });
    const add = (g: GeoSet, wallC: number, matId: string, shop: boolean) => {
      const tex = matTexture(matId, wallC, aniso), light = matId === 'gisht' || matId === 'terrakota' || matId === 'yogoch' || matId === 'koshin';
      const mk: Record<Layer, () => THREE.Material> = {
        wall: () => lam(tex ? { map: tex.t } : { color: wallC }),
        trim: () => lam({ color: tint(wallC, light ? 0.45 : 0.25) }),
        glass: () => new THREE.MeshPhongMaterial({ color: shop ? 0x6f8796 : 0x86a0b0, specular: 0x8899aa, shininess: 80, side: THREE.DoubleSide }),
        frame: () => lam({ color: shop ? 0x2e3236 : light ? 0xf1e6dc : 0x43484e }),
        sill: () => lam({ color: 0xe2ddd4 }),
        slab: () => lam({ color: 0xebe4dc }),
        rail: () => new THREE.MeshPhongMaterial({ color: 0xcfe0ea, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide, shininess: 90 }),
        bar: () => lam({ color: 0x3a3d42 }),
      };
      (Object.keys(mk) as Layer[]).forEach(L => {
        const geo = g[L]; if (!geo) return;
        const mat = this.facMat(`${this.lk?.fine ? 'nozik|' : ''}${L}|${wallC}|${matId}|${shop ? 1 : 0}|${aniso}`, mk[L]);
        const m = new THREE.Mesh(geo, mat); m.castShadow = L === 'wall' || L === 'slab' || L === 'trim'; m.receiveShadow = L !== 'rail'; m.userData.bid = b.id;
        if (L === 'rail') m.renderOrder = 12;
        this.world.add(m);
      });
    };
    const resC = b.col ? wallColor(b) : MAT_C(b.mat) ?? topC;
    add(G.res, resC, b.mat ?? 'suvoq', false);
    add(G.shop, baseC, 'suvoq', true);
    if (G.lo && bm) add(G.lo, MAT_C(bm) ?? topC, bm, nr > 0);   // 08.12: pastki qavatlar
  }

  /**
   * Balkonlar: deraza teksturasi bilan bir xil modul toʻrida (ExtrudeGeometry yon devor UV — mahalliy x yoki y koordinata),
   * har 2-modulda (uzluksiz — butun qirra boʻylab). InstancedMesh: plita, panjara, shisha, lodjiya devorlari.
   */
  private balconies(kind: Bal, tiers: TierPart[], from: number, Z: (f: number) => number, fh: number, shared: (ti: number, k: number) => boolean, plain: boolean, bpat?: BalPat, seed = 0): void {
    const slab: THREE.Matrix4[] = [], rail: THREE.Matrix4[] = [], glass: THREE.Matrix4[] = [], q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    const box = (arr: THREE.Matrix4[], cx: number, cy: number, z: number, ang: number, sx: number, sy: number, sz: number) => { q.setFromAxisAngle(Y, ang); arr.push(new THREE.Matrix4().compose(new THREE.Vector3(cx, z, -cy), q, new THREE.Vector3(sx, sy, sz))); };
    tiers.forEach((t, ti) => {
      const f0 = Math.max(t.f0, from), f1 = t.f1; if (f1 <= f0) return;
      const ring = t.ring, n = ring.length, ccw = signedArea(ring) > 0;
      for (let k = 0; k < n; k++) {
        if (shared(ti, k)) continue;
        const a = ring[k], b = ring[(k + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 6) continue;
        const ux = dx / L, uy = dy / L, ox = ccw ? uy : -uy, oy = ccw ? -ux : ux, ang = Math.atan2(dy, dx);
        const P = (s: number, d: number): XY => [a[0] + ux * s + ox * d, a[1] + uy * s + oy * d];
        if (kind === 'uzluksiz') {
          for (let f = f0; f < f1; f++) { const z = Z(f), d = 1.5, m = P(L / 2, d / 2); box(slab, m[0], m[1], z + 0.08, ang, L - 0.4, 0.16, d); const r = P(L / 2, d); box(glass, r[0], r[1], z + 0.6, ang, L - 0.4, 1.0, 0.04); }
          continue;
        }
        // deraza modullari markazlari: tekstura u = x (|dx| > |dy|) yoki y, modul markazi (j + 0,5)·MOD_W
        const useX = Math.abs(dx) > Math.abs(dy), ua = useX ? a[0] : a[1], ub = useX ? b[0] : b[1], lo = Math.min(ua, ub), hi = Math.max(ua, ub);
        const cs: number[] = [];
        // 22.12 («Mijozga taqdimot»): u yerda derazalar har devorga teng boʻlinadi (geometrik fasad kabi) — balkon ham shu modul oʻrtasida
        const teng = this.taq ? L / Math.max(1, Math.round(L / MOD_W)) : 0;
        if (teng) for (let s = teng / 2; s < L; s += teng) { if (s > 1.2 && s < L - 1.2) cs.push(s); }
        else for (let j = Math.ceil(lo / MOD_W - 0.5); (j + 0.5) * MOD_W <= hi; j++) { const s = ((j + 0.5) * MOD_W - ua) / (ub - ua) * L; if (s > 1.2 && s < L - 1.2) cs.push(s); }
        const jOf = (s: number) => teng ? Math.floor(s / teng) : Math.round(s / MOD_W);
        const bw = teng ? teng * 0.85 : Math.min(MOD_W * 0.85, MOD_W * Math.abs(L / (ub - ua || 1)) * 0.85);
        for (const s of cs) for (let f = f0; f < f1; f++) {
          if (kind !== 'fransuz' && !balAt(bpat, jOf(s), f, seed, k)) continue;
          const z = Z(f);
          if (kind === 'fransuz') { const m = P(s, 0.18); box(slab, m[0], m[1], z + 0.06, ang, bw * 0.6, 0.1, 0.36); box(rail, m[0] + ox * 0.17, m[1] + oy * 0.17, z + 0.55, ang, bw * 0.6, 0.9, 0.03); continue; }
          const d = kind === 'lodjiya' ? 0.7 : 1.2, m = P(s, d / 2), fr = P(s, d);
          box(slab, m[0], m[1], z + 0.08, ang, bw, 0.16, d);
          if (kind === 'lodjiya') {
            for (const sd of [-1, 1]) { const w2 = P(s + sd * bw / 2, d / 2); box(slab, w2[0], w2[1], z + fh / 2, ang, 0.18, fh, d); }
            box(glass, fr[0], fr[1], z + 0.15 + (fh - 0.3) / 2, ang, bw - 0.2, fh - 0.3, 0.05);
          } else {
            box(kind === 'shisha' ? glass : rail, fr[0], fr[1], z + 0.6, ang, bw, 1.0, 0.04);
            for (const sd of [-1, 1]) { const w2 = P(s + sd * bw / 2, d / 2); box(kind === 'shisha' ? glass : rail, w2[0], w2[1], z + 0.6, ang, 0.04, 1.0, d); }
          }
        }
      }
    });
    const add = (arr: THREE.Matrix4[], mat: THREE.Material, cast: boolean) => {
      if (!arr.length) return;
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, arr.length); arr.forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = cast; im.receiveShadow = true; this.world.add(im);
    };
    add(slab, new THREE.MeshLambertMaterial({ color: plain ? 0xf1efea : 0xe4e0d8 }), true);
    add(rail, new THREE.MeshLambertMaterial({ color: plain ? 0xb9b6b0 : 0x55595e, transparent: true, opacity: 0.42, depthWrite: false }), false);
    add(glass, new THREE.MeshLambertMaterial({ color: plain ? 0xe4ebef : 0xb7cddb, transparent: true, opacity: 0.45, depthWrite: false }), false);
  }

  /** buziladigan mavjud binolar sahnada koʻrsatilmaydi (parsellar qadamidan keyin) */
  hideGone = false;
  /** 06.11: aksonometriya varagʻi uslubi (4, 5, 6) — faqat drawingShot ichida oʻrnatiladi */
  paint: AxoPaint | null = null;
  setPaint(p: AxoPaint | null): void { if (p === this.paint) return; this.paint = p; if (this.lastDoc) this.update(this.lastDoc); }
  setHideGone(on: boolean): void { if (on === this.hideGone) return; this.hideGone = on; if (this.lastDoc) this.update(this.lastDoc); }
  /** Tanlov: butun sahna emas — faqat holati oʻzgargan binolar (avvalgi va yangi tanlangan; fokus yoqilsa/oʻchsa — hamma binolar) qayta quriladi */
  select(id: string | null): void {
    const prev = this.selected; this.selected = id;
    const d = this.lastDoc, B = this.bctx; if (!d) return;
    if (!B || B.doc !== d) { this.update(d); return; }
    if (prev === id) return;
    const focus = !!id && d.buildings.some(b => b.id === id), redo = new Set<string>();
    if (focus !== B.focus) d.buildings.forEach(b => redo.add(b.id)); else [prev, id].forEach(x => { if (x) redo.add(x); });
    B.focus = focus;
    this.syncLod(d, redo);
    this.rebuildBuildings(redo);
    if (this.lk?.fine && !this.aptView) this.fineNums(d, B);   // boshqa binolarning raqami sokinlashadi yoki qaytadi
  }
  /** LOD toʻplamini yangilab, oʻzgargan binolarni `redo` ga qoʻshadi */
  private syncLod(d: Project, redo: Set<string>): void {
    const ids = this.pickLod(d);
    for (const x of ids) if (!this.detIds.has(x)) redo.add(x);
    for (const x of this.detIds) if (!ids.has(x)) redo.add(x);
    this.detIds = ids; this.lodKey = [...ids].sort().join('|');
  }
  /** Tanlovni sahnani qayta qurmasdan oʻrnatish (keyin baribir update chaqiriladigan joylar uchun) */
  setSelection(id: string | null, block = this.selBlock): void { this.selected = id; this.selBlock = block; }
  /** 09.12 (egasi, Hektar g‘oyasi 3): ko‘rsatkich qatori ustida — unga kiradigan binolar sahnada ko‘k (yarim shaffof qobiq + kontur) */
  private hoverG: THREE.Group | null = null;
  setHoverBuildings(doc: Project, ids: string[] | null): void {
    if (!this.hoverG && !ids?.length) return;
    if (this.hoverG) { disposeGroup(this.hoverG); this.scene.remove(this.hoverG); this.hoverG = null; }
    if (ids && ids.length) {
      const fr = frame(doc.origin), g = new THREE.Group(); g.name = 'kpi-hover'; g.renderOrder = 40;
      const fill = new THREE.MeshBasicMaterial({ color: 0xa9c4ff, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const edge = new THREE.LineBasicMaterial({ color: 0x425ff6, transparent: true, opacity: 0.95 });
      const set = new Set(ids);
      for (const b of doc.buildings) {
        if (!set.has(b.id) || b.footprint.length < 3) continue;
        const r = b.footprint.map(fr.toLocal), LV = bLevels(doc.settings, b), g0 = Math.min(...r.map(p => this.H(p[0], p[1]))), h = Math.max(1, LV.h);
        const sh = new THREE.Shape(r.map(p => new THREE.Vector2(p[0], p[1])));
        const geo = new THREE.ExtrudeGeometry(sh, { depth: h + 0.15, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
        const m = new THREE.Mesh(geo, fill); m.position.y = g0 + LV.z0 - 0.05; m.renderOrder = 40; g.add(m);
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), edge); e.position.copy(m.position); e.renderOrder = 41; g.add(e);
      }
      this.scene.add(g); this.hoverG = g;
    }
    this.invalidate(false);
  }
  /** 09.12 (egasi: «hududdagi cheklovlar alohida qatlam boʻlsin»): sahnada yashirilgan cheklov turlari — faqat koʻrinish */
  private limHide = new Set<string>();
  get limitHidden(): ReadonlySet<string> { return this.limHide; }
  setLimitHidden(kinds: Iterable<string>): void { this.limHide = new Set(kinds); if (this.lastDoc) this.update(this.lastDoc); }
  selectLimit(id: string | null): void { if (this.selLimit === id) return; this.selLimit = id; if (this.lastDoc) this.update(this.lastDoc); }
  // Chizilgan yuzaning oʻzi tanlanadi. Eski hisobdagi burchaklar va OSM ogʻizlari bosilmaydi.
  private blockFaces: ReturnType<typeof drawingFaces> = [];
  blockAt(p: XY): number | null { return this.blockFaces.find(b => pointIn(p, b.rings))?.index ?? null; }
  selectBlock(i: number | null): void { this.selBlock = i; if (this.lastDoc) this.update(this.lastDoc); }
  setFacade(st: FacadeStyle): void { this.facade = st; if (this.lastDoc) this.update(this.lastDoc); }
  selectStreet(id: string | null): void { this.selStreet = id; if (this.lastDoc) this.update(this.lastDoc); }

  /** Ekran nuqtasidagi uchastka ichidagi mavjud bino (OSM id) */
  pickContextBuilding(clientX: number, clientY: number): number | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.rcam());
    const hit = this.ray.intersectObjects(this.world.children.filter(o => o.userData.cid != null && (o as THREE.Mesh).isMesh), false)[0];
    return hit ? (hit.object.userData.cid as number) : null;
  }

  get roundSignals() { return this.streetGeoKey?.sg.roundSignals ?? []; }
  get roundIssues() { return this.streetGeoKey?.sg.roundIssues ?? []; }
  private streetGeoKey: { rounds: Project['rounds']; site: Project['site']; roadKey: string; profiles: Project['profiles']; streets: Project['streets']; origin: Project['origin']; ctx: ContextScene | null; H: HeightFn; curbR: number; sg: ReturnType<typeof projectStreetsGeo> } | null = null;
  /** Binolar qismini qayta qurish uchun kontekst (oxirgi update dan); tanlov va LOD oʻzgarganda faqat tegishli binolar qayta quriladi */
  private bctx: BCtx | null = null;
  /* ---------- 10-band: ishlanayotgan hududni izolyatsiya qilish ----------
   * Hudud ichidagi binolar toʻliq (fasad, tom, balkon), tashqaridagilar — bitta yengil «arvoh» toʻr (oddiy prizma,
   * chiziqsiz, tanlanmaydi); hovli, avtoturargoh, yozuvlar faqat ichkarida; OSM atrof — xira fon, daraxtlarsiz. */
  private iso: LngLat[][] | null = null;
  private isoLocal: XY[][] | null = null;
  get isolated(): boolean { return !!this.iso; }
  setIsolation(rings: LngLat[][] | null, doc: Project): void {
    this.iso = rings && rings.length ? rings.map(r => r.map(p => [p[0], p[1]] as LngLat)) : null;
    this.applyIsoCtx();
    this.update(doc);
    if (this.iso) { const fr = frame(doc.origin); this.frameRings(this.iso.map(r => r.map(fr.toLocal))); }
  }
  /** binoning markazi izolyatsiya hududidami (izolyatsiya yoʻq — hamma ichkarida) */
  private inIso(r: XY[]): boolean {
    const R = this.isoLocal; if (!R) return true;
    const c = centroid(r); return R.some(q => pointInRing(c, q));
  }
  /** OSM atrof: izolyatsiyada binolar xira, chiziqlar va daraxtlar yashirin; chiqishda — asl holat */
  private applyIsoCtx(): void {
    const g = this.ctx?.group; if (!g) return;
    const on = !!this.iso || !!this.aptView;
    g.children.forEach(o => {
      const u = o.userData as { isoV?: boolean; isoM?: THREE.Material | THREE.Material[] };
      if (on) {
        if (o.name === 'binolar' || o.name === 'tomlar') {
          if (!u.isoM) { u.isoM = (o as THREE.Mesh).material; (o as THREE.Mesh).material = Scene3D.ghostMat(); }
          (o as THREE.Mesh).castShadow = false;
        } else if (o.name === 'daraxtlar' || o instanceof THREE.LineSegments || (o instanceof THREE.InstancedMesh)) {
          if (u.isoV == null) u.isoV = o.visible; o.visible = false;
        }
      } else {
        if (u.isoM) { (o as THREE.Mesh).material = u.isoM; delete u.isoM; (o as THREE.Mesh).castShadow = true; }
        if (u.isoV != null) { o.visible = u.isoV; delete u.isoV; }
      }
    });
    this.invalidate();
  }
  private static ghost: THREE.MeshLambertMaterial | null = null;
  private static ghostMat(): THREE.MeshLambertMaterial {
    if (!Scene3D.ghost) { Scene3D.ghost = new THREE.MeshLambertMaterial({ color: 0xf2f0ec, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }); Scene3D.ghost.userData.iso = true; }
    return Scene3D.ghost;
  }
  /** 11-band: kvartiralar koʻrinishi — binolar oʻrnida xonadon hajmlari; bid → turar qavatlar [f0, f1) (bino pastidan) */
  private aptView: Map<string, { f0: number; f1: number }> | null = null;
  private aptViewKey = '';
  get aptViewOn(): boolean { return !!this.aptView; }
  setAptView(v: Map<string, { f0: number; f1: number }> | null): void {
    const k = v ? [...v].map(([id, x]) => `${id}:${x.f0}-${x.f1}`).sort().join('|') : '';
    if (k === this.aptViewKey && !!v === !!this.aptView) return;
    this.aptView = v; this.aptViewKey = k;
    this.applyIsoCtx();
    if (this.lastDoc) this.update(this.lastDoc);
  }
  /** «Arvoh» qismi (qavatlar oraligʻi) yoki null — bino toʻliq chiziladi */
  private ghostPart(b: Project['buildings'][number], r: XY[]): [number, number][] | null {
    if (this.aptView) {
      const p = this.aptView.get(b.id); if (!p) return [[0, b.floors]];
      const out: [number, number][] = []; if (p.f0 > 0) out.push([0, p.f0]); if (p.f1 < b.floors) out.push([p.f1, b.floors]);
      return out;
    }
    return this.inIso(r) ? null : [[0, b.floors]];
  }
  /** Hududdan tashqaridagi (yoki kvartiralar koʻrinishidagi) loyiha binolari: bitta toʻr, oddiy prizmalar */
  private isoGhosts(doc: Project, fr: ReturnType<typeof frame>, _fh: number): void {
    const pos: number[] = [];
    for (const b of doc.buildings) {
      const r0 = b.footprint.map(fr.toLocal), parts = this.ghostPart(b, r0); if (!parts?.length) continue;
      const r = signedArea(r0) < 0 ? [...r0].reverse() : r0;
      const LV = bLevels(doc.settings, b), g0 = Math.min(...r.map(p => this.H(p[0], p[1])));
      const tri = THREE.ShapeUtils.triangulateShape(r.map(p => new THREE.Vector2(p[0], p[1])), []);
      for (const [fa, fb] of parts) {
        const z0 = g0 + LV.at(fa), z1 = g0 + LV.at(Math.max(fa + 1, fb));
        for (let i = 0; i < r.length; i++) {
          const a = r[i], c = r[(i + 1) % r.length];
          pos.push(a[0], z0, -a[1], c[0], z0, -c[1], c[0], z1, -c[1], a[0], z0, -a[1], c[0], z1, -c[1], a[0], z1, -a[1]);
        }
        for (const t of tri) for (const k of t) pos.push(r[k][0], z1, -r[k][1]);
      }
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, Scene3D.ghostMat()); m.renderOrder = 9; m.userData.layer = 3; m.userData.isoGhost = true; this.world.add(m);
  }

  private buildTagged(doc: Project, bi: number, B: BCtx): void {
    const n0 = this.world.children.length, id = doc.buildings[bi].id;
    if (this.aptView || (this.isoLocal && !this.inIso(doc.buildings[bi].footprint.map(B.fr.toLocal)))) return;
    if (!this.bkBld(doc, bi, B)) { this.buildOne(doc, bi, B); if (this.lk?.fine) this.fineBld(doc, bi, B, n0); }
    for (let i = n0; i < this.world.children.length; i++) this.world.children[i].userData.bOwner = id;
  }
  /** 24.12: Binokorda tahrirlangan bino — oʻsha yerdagi oʻz shakli (scene/bkbino.ts). Oyoq izi keyin oʻzgartirilgan boʻlsa — false, odatdagi bino chiziladi */
  private bkBld(doc: Project, bi: number, B: BCtx): boolean {
    const b = doc.buildings[bi], r = b.footprint.map(B.fr.toLocal), s = bkShakl(b, r); if (!s) return false;
    const st = B.st, sel = b.id === this.selected, dim = B.focus && !sel, pc = this.paint ? paintColor(this.paint, b.floors) : null, pe = this.paint ? paintEdge(this.paint) : null, bitta = pc ?? (st === 'funksiya' ? this.zc(b.use) ?? C.bld : null);
    addAll(this.world, bkBino(s.R, s.y, { bid: b.id, base: B.P3[bi].base, sel, dim, fine: this.lk?.fine ?? null, selC: this.lk?.sel ?? '#2a6fb0', bitta, toliq: bitta == null ? this.bkToliq(doc, bi) : null,
      chiziq: () => new THREE.LineBasicMaterial({ color: pe ? pe.color : st === 'minimal' ? 0x1d1d1b : C.edge, transparent: true, opacity: pe ? pe.opacity : dim ? 0.18 : st === 'minimal' ? 0.9 : st === 'arctic' ? 0.22 : 0.5 }) }));
    return true;
  }
  /** Qaytgan binolarning toʻliq koʻrinishi hammasida birga koʻpi bilan shuncha uchburchak: undan ortigʻi yengil shaklda qoladi */
  private static BK_UCH = 900_000;
  private bkToliq(doc: Project, bi: number): ToliqQism[] | null {
    const { id, bk } = doc.buildings[bi]; if (!bk) return null;
    const t = toliqOl(doc.id, bk.id, bk.iz, id, () => { if (this.bctx?.doc.buildings.some(x => x.id === id && x.bk?.iz === bk.iz)) this.rebuildBuildings(new Set([id])); });
    return t && doc.buildings.slice(0, bi).reduce((s, b) => s + (b.bk ? toliqSoni(b.bk.iz) : 0), t.n) <= Scene3D.BK_UCH ? t.L : null;
  }
  /** 22.12: «Nozik» uslubida bino — siyoh kontur va devor sheyderidagi derazalar (`nozik.ts`); deraza oʻlchovlari loyihanikidan */
  private fineBld(doc: Project, bi: number, B: BCtx, n0: number): void {
    const b = doc.buildings[bi], LV = bLevels(doc.settings, b), g0 = Math.min(...b.footprint.map(p => { const q = B.fr.toLocal(p); return this.H(q[0], q[1]); })), spec = this.facadeSpec(b);
    const sel = b.id === this.selected, office = b.use === 'ofis' || b.use === 'mehmonxona', parking = b.use === 'avtoturargoh';   // avtoturargoh (stilobat, koʻp qavatli) — derazasiz, faqat qavat chiziqlari
    const glass: FineWin = { w: 0.94, sill: 0.05, head: 99 }, shop: FineWin = { w: 0.86, sill: 0.15, head: 3.2 };
    const objs = this.world.children.splice(n0); for (const o of objs) o.parent = null;
    addAll(this.world, fineBuilding(objs, this.lk!.fine!, {
      z: Array.from({ length: b.floors + 1 }, (_, f) => g0 + LV.at(f)), nr: Math.min(b.nonRes, b.floors - (b.gen?.kind === 'stilobat' ? 0 : 1)),
      low: parking || !spec ? null : shop, up: parking || b.hall || !spec ? null : office ? glass : { w: spec.w, sill: spec.sill, head: spec.head }, sel, dim: B.focus && !sel, foot: b.z0 ? 0 : 0.34, glass: this.fineMat, ...this.fineNear(B, bi), ...(b.gen?.kind === 'uy' || b.gen?.kind === 'taunhaus' ? { ring: b.footprint.map(p => B.fr.toLocal(p)) } : {}),
    }, this.lk!.sel));
  }
  /** «Nozik»: binoning pogʻonalari dunyo balandligida — sahnada chizilgani kabi (tom ichidagi va qiya tizmadan yuqori qavatlar kirmaydi) */
  private fineTiers(B: Pick<BCtx, 'doc' | 'TP' | 'P3'>, i: number): FinePart[] {
    const b = B.doc.buildings[i], L = bLevels(B.doc.settings, b), g = B.P3[i].base - L.z0, sl = isSlant(b.slant) ? b.slant : null, tekis = shapeOf(b.roof) === 'tekis';
    const top = sl && isRidge(sl.mode) && tekis && !isConcave(B.P3[i].ring) ? Math.max(1, Math.min(b.floors - 1, sl.lo)) : b.floors - (tekis ? 0 : roofFloors(b));
    const T: FinePart[] = B.TP[i].filter(t => t.f0 < top).map(t => ({ ring: t.ring, y0: g + L.at(t.f0), y1: g + L.at(Math.min(t.f1, top)), ...(sl?.mode === 'qiya' && t.f0 > 0 ? { slope: true } : {}) }));
    if (!tekis && T.length) { const t = T[T.length - 1]; t.pitch = [shapeOf(b.roof), b.eave ?? 0, roofFloors(b), b.mStyle ?? ''].join('|'); t.cheti = (b.eave ? eaveRing(t.ring, b.eave) : null) ?? t.ring; } return T;
  }
  /** 23.12: pogʻonali yoki qiya tomli bino va unga tutash binolar — tekis davom etgan devor, tom va choklar uchun (`FineBld.near`); boshqa binolarda kerak emas */
  private fineNear(B: BCtx, i: number): { parts: FinePart[]; near: FinePart[] } | null {
    const M = (B.FN ??= new Map()), hit = M.get(i); if (hit !== undefined) return hit;
    const bb = (B.BB ??= B.TP.map(T => { const p = T.flatMap(t => t.ring); return [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))]; })), a = bb[i], own = B.TP[i].length > 1 || shapeOf(B.doc.buildings[i].roof) !== 'tekis', near: FinePart[] = [], parts = this.fineTiers(B, i), y1 = parts[parts.length - 1]?.y1 ?? 0;
    bb.forEach((q, j) => {
      if (j === i || (!own && B.TP[j].length < 2) || a[0] > q[2] + 0.4 || q[0] > a[2] + 0.4 || a[1] > q[3] + 0.4 || q[1] > a[3] + 0.4 || (this.isoLocal && !this.inIso(B.P3[j].ring))) return;
      const n = this.fineTiers(B, j); if (!n.length || n[0].y0 > y1 - 0.3 || n[n.length - 1].y1 < B.P3[i].base + 0.3) return;   // stilobat ustidagi yoki ostidagi bino — qoʻshni emas
      near.push(...n.map(t => (j < i ? { ...t, skip: true } : t)));
    });
    const r = own || near.length ? { parts, near } : null; M.set(i, r); return r;
  }
  /** tomlarda qavat soni — yozuv ustqurmalardan va chetdan uzoq joyda */
  private numMemo = new NumMemo<Omit<FineNum, 'text' | 'dim'>>();
  private fineNums(doc: Project, B: BCtx): void {
    const out: FineNum[] = [], old = this.world.children.filter(o => o.userData.fineNum) as THREE.Mesh[];
    for (const o of old) { this.world.remove(o); o.geometry.dispose(); (o.material as THREE.Material).dispose(); }   // ustqurma yoki qavat oʻzgarsa — raqam joyi ham
    const roofs = new Map<string, FineRoof>(); for (const o of this.world.children) if (o.userData.fineRoof) roofs.set(o.userData.bOwner as string, o.userData.fineRoof as FineRoof);
    doc.buildings.forEach((b, i) => {
      const r = b.footprint.map(B.fr.toLocal); if (area(r) < 40 || !this.inIso(r)) return; const s = bkShakl(b, r), bt = s && bkTomi(s.y), bw = s && ((P: [number, number][]) => P.map(p => bkDunyo(s.R, p[0], p[1])));   // 24.12: Binokorda tahrirlangan bino — tomi va qutilari oʻziniki
      const T = B.TP[i], ring = bt ? bw!(bt.ring) : T[T.length - 1]?.ring ?? r, text = String((b.z0 ?? 0) + b.floors), kes = isSlant(b.slant) && b.slant.mode === 'qiya', R = roofs.get(b.id), dim = B.focus && b.id !== this.selected, tom = kes ? r : ring;
      const bx = bt ? bt.qutilar.map(q => ({ ring: bw!(q.ring), h: (q.z - bt.z) / 1000 })) : B.RB.get(b.id) ?? [], u = roofUseOf(b), pvli = !bt && u.pv > 0 && !dim && shapeOf(b.roof) === 'tekis' && !isSlant(b.slant), y0 = B.P3[i].base + (bt ? bt.z / 1000 : bLevels(doc.settings, b).h); let past = y0; if (R) for (let k = 1; k < R.tris.length; k += 3) past = Math.min(past, R.tris[k]);
      const yon = tallNear(tom, past, B.P3, B.P3[i]), kalit = JSON.stringify([ring, kes ? r : 0, y0, pvli ? u : 0, bx.map(q => [q.ring, q.h]), yon.map(q => [q.ring, q.top])]);
      out.push({ ...this.numMemo.get(b.id, R, kalit, () => {
        const tekis = (): { at: XY; y: number; panel: boolean } => { const pv = pvli ? roofZones(ring, u).pv : [], at = roofSpot(ring, bx.map(x => x.ring), pv, yon, y0), panel = pv.some(z => insideRings(at, [z])); return { at, panel, y: y0 + (panel ? 0.9 : 0) }; };   // butun tom panel bilan band boʻlsa — raqam panellar ustida
        const [s1, s2] = R ? roofSpots(R, tom, yon) : [];
        if (!s1) { const { at, y, panel } = tekis(), two = panel ? null : numBack(ring, bx, at, y, yon); return { x: at[0], y, z: -at[1], ...(two ? { two } : {}) }; }
        const two: FineNum['two'] = s2 ? { at: [s2.at[0], s2.at[1], -s2.at[2]], n: s2.n } : kes ? (({ at, y }) => ({ at: [at[0], y, -at[1]], n: [0, 1, 0] }) as FineNum['two'])(tekis()) : undefined;   // qiya kesilgan bino orqadan qaralganda — raqam tekis tepasida
        return { x: s1.at[0], y: s1.at[1], z: -s1.at[2], n: s1.n, ...(two ? { two } : {}) };
      }), text, dim });
    });
    this.numMemo.keep(new Set(doc.buildings.map(b => b.id)));
    const m = fineNumbers(out, this.lk!.fine!); if (m) { m.userData.floorLbl = true; this.world.add(m); }
  }
  /** Faqat koʻrsatilgan binolarni qayta qurish (qolgan sahna — koʻchalar, dahalar, hovlilar, yozuvlar — tegilmaydi) */
  private rebuildBuildings(ids: Set<string>): void {
    this.liteDirty = true;
    const B = this.bctx, doc = B?.doc; if (!B || !doc || !ids.size) return;
    const old = this.world.children.filter(o => ids.has(o.userData.bOwner as string));
    for (const id of ids) this.bCache.delete(id);
    const G = this.bKeyG(doc, B), p3 = { s: null as string | null };   // 10.12: qayta qurilgan binolar keshga kaliti bilan yoziladi — tanlovdan keyingi birinchi tahrir ham tez
    if (old.length) { const tmp = new THREE.Group(); old.forEach(o => tmp.add(o)); disposeGroup(tmp); }
    doc.buildings.forEach((b, bi) => {
      if (!ids.has(b.id)) return;
      const n0 = this.world.children.length; this.buildTagged(doc, bi, B);
      this.bCache.set(b.id, { k: this.bKey1(b, B, G, p3), objs: this.world.children.slice(n0) });
      this.restyle(this.world.children.slice(n0));
      for (const o of this.world.children.slice(n0)) o.userData.layer ??= 3;
    });
    this.invalidate();
  }
  /** 22.12: hajmli quyosh panellari — har qator bitta yupqa quti (ustida modullar teksturasi); stand — tekis tomda tayanch ustunchalar bilan */
  private pvPanels(runs: PvRun[], z0: number, bid: string, stand: boolean, plain: boolean): void {
    if (!runs.length) return;
    const T = 0.05, top: number[] = [], uv: number[] = [], fr: number[] = [];
    const at = (r: PvRun, a: number, b: number, c: number): V3 => { const p = [0, 1, 2].map(i => r.o[i] + r.e[i] * a + r.s[i] * b + r.nrm[i] * c); return [p[0], z0 + p[2], -p[1]]; };
    const quad = (o: number[], A: V3, B: V3, C: V3, D: V3) => o.push(...A, ...B, ...C, ...A, ...C, ...D);
    for (const r of runs) {
      const W = r.n * MOD.w, L = MOD.l, c = [[0, 0], [W, 0], [W, L], [0, L]];
      quad(top, at(r, 0, 0, T), at(r, W, 0, T), at(r, W, L, T), at(r, 0, L, T)); uv.push(0, 0, r.n, 0, r.n, 1, 0, 0, r.n, 1, 0, 1);
      quad(fr, at(r, 0, L, 0), at(r, W, L, 0), at(r, W, 0, 0), at(r, 0, 0, 0));
      for (let i = 0; i < 4; i++) { const [a, b] = c[i], [a2, b2] = c[(i + 1) % 4]; quad(fr, at(r, a, b, 0), at(r, a2, b2, 0), at(r, a2, b2, T), at(r, a, b, T)); }
      if (!stand) continue;
      // tayanchlar: har 3 modulda orqa (baland) va old ustuncha
      const k = Math.max(1, Math.ceil(r.n / 3)), t = 0.03;
      for (let i = 0; i <= k; i++) for (const b of [0.25, L - 0.25]) {
        const q = at(r, 0.1 + (W - 0.2) * i / k, b, 0), s: [number, number][] = [[-t, t], [t, t], [t, -t], [-t, -t]];
        for (let j = 0; j < 4; j++) { const [ax, az] = s[j], [bx, bz] = s[(j + 1) % 4]; quad(fr, [q[0] + ax, z0, q[2] + az], [q[0] + bx, z0, q[2] + bz], [q[0] + bx, q[1], q[2] + bz], [q[0] + ax, q[1], q[2] + az]); }
      }
    }
    const add = (p: number[], m: THREE.Material, u?: number[], face = false) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals();
      const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.userData.bid = bid; o.userData.roofZone = 'pv'; if (face) { o.userData.pvTop = true; g.userData.pvN = runs.map(r => r.n); } this.world.add(o);
    };
    add(top, new THREE.MeshLambertMaterial(plain ? { color: 0xd3d9e0 } : { map: solarTex() }), plain ? undefined : uv, true);
    add(fr, new THREE.MeshLambertMaterial({ color: plain ? 0xe6e6e4 : 0xb4b8bc }));
  }
  /** 10.12: tom derazalari — qiya yuzalarda, har tom qavati oʻrtasida 3,2 m qadam bilan qora oyna (v — three koordinatalari, uchburchaklar) */
  private skylights(v: number[], fh: number, bid: string, z0?: number, rf?: number, dormer?: { wall: number; roof: number; box?: boolean }, flush = false): void {
    const fq: number[] = [], fq2: number[] = [], seen: [number, number, number][] = [];   // 11.12: zamonaviy mansarda — tekis katta derazalar (rom + oyna)
    const dq: number[] = [], dw: number[] = [], dr: number[] = [];   // dormer: oyna, devorlar, tomcha
    const q: number[] = [], n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), u = new THREE.Vector3(), sv = new THREE.Vector3();
    let ymin = Infinity, ymax = -Infinity, mx = 0, mz = 0; for (let i = 1; i < v.length; i += 3) { ymin = Math.min(ymin, v[i]); ymax = Math.max(ymax, v[i]); mx += v[i - 1]; mz += v[i + 1]; } mx /= v.length / 3; mz /= v.length / 3;
    const lv: number[] = []; if (z0 != null && rf) for (let j = 0; j < rf; j++) lv.push(z0 + (j + 0.55) * fh); else for (let y = ymin + fh * 0.6; y < ymax - 0.8; y += fh) lv.push(y);
    for (let i = 0; i < v.length; i += 9) {
      const A = [v[i], v[i + 1], v[i + 2]], Bv = [v[i + 3], v[i + 4], v[i + 5]], Cv = [v[i + 6], v[i + 7], v[i + 8]];
      e1.set(Bv[0] - A[0], Bv[1] - A[1], Bv[2] - A[2]); e2.set(Cv[0] - A[0], Cv[1] - A[1], Cv[2] - A[2]); n.crossVectors(e1, e2).normalize(); if (flush ? n.x * (A[0] - mx) + n.z * (A[2] - mz) < 0 : n.y < 0) n.negate();   // tekis derazalar — tashqi tomonda (tashqariga ogʻgan devorda ham)
      if (flush ? Math.abs(n.y) > 0.6 : (n.y < 0.2 || n.y > 0.95)) continue;
      for (const yc of dormer?.box ? lv.slice(0, 1) : lv) {   // box — bitta dormer barcha tom qavatlari balandligida
        const pts: number[][] = []; for (const [P, Q] of [[A, Bv], [Bv, Cv], [Cv, A]]) { if ((P[1] - yc) * (Q[1] - yc) < 0) { const t = (yc - P[1]) / (Q[1] - P[1]); pts.push([P[0] + (Q[0] - P[0]) * t, yc, P[2] + (Q[2] - P[2]) * t]); } }
        if (pts.length < 2) continue;
        const L = Math.hypot(pts[1][0] - pts[0][0], pts[1][2] - pts[0][2]); if (L < 2.4) continue;
        u.set((pts[1][0] - pts[0][0]) / L, 0, (pts[1][2] - pts[0][2]) / L); sv.crossVectors(n, u).normalize(); if (sv.y < 0) sv.negate();
        const k = Math.floor((L - 1.6) / 3.2) + 1, off = (L - (k - 1) * 3.2) / 2;
        for (let j = 0; j < k; j++) {
          if (dormer && n.y < 0.93) {   // 11.12: dormer — tomdan chiqib turgan deraza uychasi (old devori tik, ikki nishabli tomcha)
            { const cx = pts[0][0] + u.x * (off + j * 3.2), cz = pts[0][2] + u.z * (off + j * 3.2); if (seen.some(([x, y, z]) => Math.abs(y - yc) < 0.5 && Math.hypot(x - cx, z - cz) < 2.2)) continue; seen.push([cx, yc, cz]); }   // uchburchaklar chokida takror dormer yoʻq
            const bx = !!dormer.box, t = off + j * 3.2, hx = n.x / Math.hypot(n.x, n.z), hz = n.z / Math.hypot(n.x, n.z), tg = Math.sqrt(1 - n.y * n.y) / n.y, h = bx ? Math.max(1.8, (rf || 1) * fh - 0.45) : 1.7, w = bx ? 0.75 : 0.8, rr = bx ? 0 : 0.55;   // box — zamonaviy: baland, tekis tepali quti
            const b0 = [pts[0][0] + u.x * t, yc - 0.7, pts[0][2] + u.z * t]; // old devor pasti — qiyalik ustida (yc − 0,7 balandlikda)
            const sh = 0.7 / tg; b0[0] += hx * sh; b0[2] += hz * sh;   // qiyalikda shu balandlikka mos nuqta (pastga — tashqariga)
            const at = (side: number, up: number, back: number) => [b0[0] + u.x * w * side - hx * back, b0[1] + up, b0[2] + u.z * w * side - hz * back];
            const D1 = h / tg, D2 = (h + rr) / tg;
            const FL = at(-1, 0, 0), FR = at(1, 0, 0), TL = at(-1, h, 0), TR = at(1, h, 0), BL = at(-1, h, D1), BR = at(1, h, D1), RF = at(0, h + rr, -0.15), RB = at(0, h + rr, D2);
            const TLo = at(-1.12, h - 0.08, -0.15), TRo = at(1.12, h - 0.08, -0.15), BLo = at(-1.12, h - 0.08, D1), BRo = at(1.12, h - 0.08, D1);
            dw.push(...FL, ...FR, ...TR, ...FL, ...TR, ...TL, ...TL, ...TR, ...at(0, h + rr, 0), ...FL, ...TL, ...BL, ...FR, ...TR, ...BR);
            if (bx) dr.push(...TLo, ...TRo, ...BRo, ...TLo, ...BRo, ...BLo); else dr.push(...TLo, ...RF, ...RB, ...TLo, ...RB, ...BLo, ...TRo, ...RF, ...RB, ...TRo, ...RB, ...BRo);
            const o = (side: number, up: number) => [b0[0] + u.x * side + hx * 0.03, b0[1] + up, b0[2] + u.z * side + hz * 0.03];
            if (bx) for (let k = 0; k < (rf || 1); k++) { const a0 = k ? k * fh - 0.05 : 0.12, a1 = Math.min(h - 0.12, (k + 1) * fh - 0.25); dq.push(...o(-0.62, a0), ...o(0.62, a0), ...o(0.62, a1), ...o(-0.62, a0), ...o(0.62, a1), ...o(-0.62, a1)); }   // har qavatda oyna, orasida plita
            else dq.push(...o(-0.5, 0.3), ...o(0.5, 0.3), ...o(0.5, 1.45), ...o(-0.5, 0.3), ...o(0.5, 1.45), ...o(-0.5, 1.45));
            continue;
          }
          if (flush) {   // tom/fronton tekisligida, qavat balandligicha
            const t0 = off + j * 3.2, cx = pts[0][0] + u.x * t0, cz = pts[0][2] + u.z * t0; if (seen.some(([x, y, z]) => Math.abs(y - yc) < 0.5 && Math.hypot(x - cx, z - cz) < 2.0)) continue; seen.push([cx, yc, cz]);
            const t = t0, hh = Math.max(0.6, fh / 2 - 0.45) / Math.max(0.35, Math.sqrt(1 - n.y * n.y)), F = (a: number, b2: number, o: number) => { const c = [pts[0][0] + u.x * t + n.x * o, yc + n.y * o, pts[0][2] + u.z * t + n.z * o]; return [c[0] + u.x * a + sv.x * b2, c[1] + sv.y * b2, c[2] + u.z * a + sv.z * b2]; };
            fq.push(...F(-0.85, -hh - 0.1, 0.04), ...F(0.85, -hh - 0.1, 0.04), ...F(0.85, hh + 0.1, 0.04), ...F(-0.85, -hh - 0.1, 0.04), ...F(0.85, hh + 0.1, 0.04), ...F(-0.85, hh + 0.1, 0.04));
            fq2.push(...F(-0.72, -hh, 0.07), ...F(0.72, -hh, 0.07), ...F(0.72, hh, 0.07), ...F(-0.72, -hh, 0.07), ...F(0.72, hh, 0.07), ...F(-0.72, hh, 0.07));
            continue;
          }
          const t = off + j * 3.2, c = [pts[0][0] + u.x * t + n.x * 0.06, yc + n.y * 0.06, pts[0][2] + u.z * t + n.z * 0.06];
          const P = (a: number, b2: number) => [c[0] + u.x * a + sv.x * b2, c[1] + sv.y * b2, c[2] + u.z * a + sv.z * b2];
          const p1 = P(-0.45, -0.65), p2 = P(0.45, -0.65), p3 = P(0.45, 0.65), p4 = P(-0.45, 0.65); q.push(...p1, ...p2, ...p3, ...p1, ...p3, ...p4);
        }
      }
    }
    if (dormer && dw.length) for (const [a, col] of [[dw, dormer.wall], [dr, dormer.roof], [dq, 0x34424d]] as [number[], number][]) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide, ...(a === dq ? { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 } : {}) })); m.castShadow = a !== dq; m.userData.bid = bid; m.userData.roofWin = true; this.world.add(m);
      if (a !== dq) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ color: 0x3a3a3a, transparent: true, opacity: 0.35 })); l.userData.roofWin = true; this.world.add(l); }
    }
    for (const [a, col, o] of [[fq, 0x2f3236, -2], [fq2, 0x5d7584, -4]] as [number[], number, number][]) if (a.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: o, polygonOffsetUnits: o * 2 })); m.userData.bid = bid; m.userData.roofWin = true; this.world.add(m);
    }
    if (!q.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x34424d, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); m.userData.bid = bid; m.userData.roofWin = true; this.world.add(m);
  }
  /**
   * 11.12: zamonaviy mansarda dormerlari — bitta quti barcha tom qavatlari balandligida, tepasi tekis tom sathida (tomdan chiqmaydi).
   * Bir tekislikdagi uchburchaklar birlashtiriladi (chokda ikki dormer tushmasin), chetlardan 1,2 m, qadam 3,3 m.
   */
  private boxDormers(v: number[], fh: number, bid: string, z0: number, rf: number, col: number): void {
    const by = z0 + 0.25, top = z0 + rf * fh - 0.04, yc = z0 + 0.6, H = top - by; if (H < 1.5) return;
    const segs = new Map<string, { hx: number; hz: number; ux: number; uz: number; off: number; a: number; b: number; tg: number }>();
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < v.length; i += 9) {
      const A = [v[i], v[i + 1], v[i + 2]], B = [v[i + 3], v[i + 4], v[i + 5]], C = [v[i + 6], v[i + 7], v[i + 8]];
      e1.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]); e2.set(C[0] - A[0], C[1] - A[1], C[2] - A[2]); n.crossVectors(e1, e2).normalize(); if (n.y < 0) n.negate();
      if (n.y < 0.05 || n.y > 0.6) continue;
      const pts: number[][] = []; for (const [P, Q] of [[A, B], [B, C], [C, A]]) if ((P[1] - yc) * (Q[1] - yc) < 0) { const t = (yc - P[1]) / (Q[1] - P[1]); pts.push([P[0] + (Q[0] - P[0]) * t, P[2] + (Q[2] - P[2]) * t]); }
      if (pts.length < 2) continue;
      const hl = Math.hypot(n.x, n.z), hx = n.x / hl, hz = n.z / hl, ux = -hz, uz = hx, off = pts[0][0] * hx + pts[0][1] * hz;
      const s0 = pts[0][0] * ux + pts[0][1] * uz, s1 = pts[1][0] * ux + pts[1][1] * uz, key = `${Math.round(hx * 200)}|${Math.round(hz * 200)}|${Math.round(off * 2)}`;
      const g = segs.get(key); if (g) { g.a = Math.min(g.a, s0, s1); g.b = Math.max(g.b, s0, s1); } else segs.set(key, { hx, hz, ux, uz, off, a: Math.min(s0, s1), b: Math.max(s0, s1), tg: hl / n.y });
    }
    const dw: number[] = [], dr: number[] = [], dq: number[] = [], w = 0.75, step = 3.3, mg = 1.2;
    for (const g of segs.values()) {
      const L = g.b - g.a - 2 * mg; if (L < 1.6) continue;
      const k = Math.floor((L - 1.5) / step) + 1, st = g.a + mg + (L - (k - 1) * step) / 2;
      for (let j = 0; j < k; j++) {
        const s = st + j * step, sh = (yc - by) / g.tg, b0 = [g.ux * s + g.hx * (g.off + sh), by, g.uz * s + g.hz * (g.off + sh)];
        const at = (side: number, up: number, back: number) => [b0[0] + g.ux * w * side - g.hx * back, b0[1] + up, b0[2] + g.uz * w * side - g.hz * back];
        const D1 = H / g.tg + 0.05, FL = at(-1, 0, 0), FR = at(1, 0, 0), TL = at(-1, H, 0), TR = at(1, H, 0), BL = at(-1, H, D1), BR = at(1, H, D1);
        dw.push(...FL, ...FR, ...TR, ...FL, ...TR, ...TL, ...FL, ...TL, ...BL, ...FR, ...TR, ...BR);
        const TLo = at(-1.08, H, -0.1), TRo = at(1.08, H, -0.1), BLo = at(-1.08, H, D1), BRo = at(1.08, H, D1); dr.push(...TLo, ...TRo, ...BRo, ...TLo, ...BRo, ...BLo);
        const o = (side: number, up: number) => [b0[0] + g.ux * side + g.hx * 0.03, b0[1] + up, b0[2] + g.uz * side + g.hz * 0.03];
        for (let f = 0; f < rf; f++) { const a0 = Math.max(0.12, z0 + f * fh + 0.1 - by), a1 = Math.min(H - 0.12, z0 + (f + 1) * fh - 0.2 - by); if (a1 - a0 > 0.5) dq.push(...o(-0.62, a0), ...o(0.62, a0), ...o(0.62, a1), ...o(-0.62, a0), ...o(0.62, a1), ...o(-0.62, a1)); }
      }
    }
    for (const [a, c] of [[dw, col], [dr, col], [dq, 0x34424d]] as [number[], number][]) if (a.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, ...(a === dq ? { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 } : {}) })); m.castShadow = a !== dq; m.userData.bid = bid; m.userData.roofWin = true; this.world.add(m);
      if (a !== dq) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ color: 0x3a3a3a, transparent: true, opacity: 0.35 })); l.userData.roofWin = true; this.world.add(l); }
    }
  }
  /** 11.12: terrasa toʻsigʻi — pogʻonaning ochiq (keyingi pogʻona tashqarisidagi) chetida, 1,2 m (ShNQ 2.03.10-24, 65-band: foydalaniladigan tom) */
  private terraceRails(tiers: { f0: number; f1: number; ring: XY[] }[], Zb: (f: number) => number, bid: string, H = 1.2): void {
    const inR = (p: XY, R: XY[]) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const a = R[i], b = R[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const dR = (p: XY, R: XY[]) => Math.min(...R.map((a, i) => segDist(p, a, R[(i + 1) % R.length])));
    const gl: number[] = [], ln: number[] = [];
    for (let i = 0; i < tiers.length - 1; i++) {
      const A = tiers[i].ring, B = tiers[i + 1].ring, z = Zb(tiers[i].f1);
      for (let k = 0; k < A.length; k++) {
        const a = A[k], b = A[(k + 1) % A.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue;
        // qirra boʻylab 1 m qadam: keyingi pogʻona tashqarisida va undan > 0,5 m uzoq boʻlaklar — terrasa cheti
        const n = Math.max(1, Math.round(L)); let s0 = -1;
        for (let j = 0; j <= n; j++) {
          const t = j / n, p: XY = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], open = j < n && (() => { const m: XY = [a[0] + (b[0] - a[0]) * (t + 0.5 / n), a[1] + (b[1] - a[1]) * (t + 0.5 / n)]; return !inR(m, B) && dR(m, B) > 0.5; })();
          if (open && s0 < 0) s0 = j;
          if ((!open || j === n) && s0 >= 0) { const p0: XY = [a[0] + (b[0] - a[0]) * s0 / n, a[1] + (b[1] - a[1]) * s0 / n], p1 = p;
            gl.push(p0[0], z, -p0[1], p1[0], z, -p1[1], p1[0], z + H, -p1[1], p0[0], z, -p0[1], p1[0], z + H, -p1[1], p0[0], z + H, -p0[1]);
            ln.push(p0[0], z + H, -p0[1], p1[0], z + H, -p1[1]); s0 = -1; }
        }
      }
    }
    if (!gl.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(gl, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xbcd3de, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })); m.userData.bid = bid; m.renderOrder = 5; this.world.add(m);
    const gL = new THREE.BufferGeometry(); gL.setAttribute('position', new THREE.Float32BufferAttribute(ln, 3)); const l = new THREE.LineSegments(gL, new THREE.LineBasicMaterial({ color: 0x2e3438 })); l.userData.bid = bid; l.userData.terrRail = true; this.world.add(l);
  }
  /** 10.12: terrasalarda daraxtlar — har pogʻonaning ochiq qismida (keyingi pogʻona tashqarisida) 3,4 m toʻrda */
  private terraceTrees(tiers: { f0: number; f1: number; ring: XY[] }[], Zb: (f: number) => number, bid: string): void {
    const inR = (p: XY, R: XY[]) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const a = R[i], b = R[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const dR = (p: XY, R: XY[]) => Math.min(...R.map((a, i) => segDist(p, a, R[(i + 1) % R.length])));
    const at: number[] = [];
    for (let i = 0; i < tiers.length - 1; i++) {
      const t = tiers[i], nx = tiers[i + 1].ring, xs = t.ring.map(p => p[0]), ys = t.ring.map(p => p[1]);
      for (let x = Math.min(...xs) + 1.7; x < Math.max(...xs); x += 3.4) for (let y = Math.min(...ys) + 1.7; y < Math.max(...ys); y += 3.4) {
        const p: XY = [x, y]; if (!inR(p, t.ring) || inR(p, nx) || dR(p, t.ring) < 1.1 || dR(p, nx) < 1.3) continue;
        if ((Math.floor(x * 7.3 + y * 3.1) & 3) === 0) continue;   // biroz siyrak
        at.push(x, Zb(t.f1), y);
      }
    }
    const n = at.length / 3; if (!n) return;
    if (this.lk?.fine) { const pts = Array.from({ length: n }, (_, i): [number, number, number] => [at[3 * i], at[3 * i + 2], at[3 * i + 1]]); for (const o of fineTrees(pts, this.H, this.finePal!, false, !Scene3D.LOW, 0.42)) { o.userData.bid = bid; o.userData.layer = 3; this.world.add(o); } return; }
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.15, 0), new THREE.MeshLambertMaterial({ color: 0x6f9a52, flatShading: true }), n);
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.12, 1.4, 5), new THREE.MeshLambertMaterial({ color: 0x6b5a48 }), n);
    const M = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const s = 0.8 + ((i * 37) % 10) / 25; M.makeScale(s, s * 1.15, s).setPosition(at[3 * i], at[3 * i + 1] + 1.4 + s, -at[3 * i + 2]); crown.setMatrixAt(i, M); M.makeScale(1, 1, 1).setPosition(at[3 * i], at[3 * i + 1] + 0.7, -at[3 * i + 2]); trunk.setMatrixAt(i, M); }
    for (const o of [crown, trunk]) { o.castShadow = true; o.userData.bid = bid; o.userData.layer = 3; this.world.add(o); }
  }
  private buildOne(doc: Project, bi: number, B: BCtx): void {
    const b = doc.buildings[bi], { fr, fh, aniso, TP, P3, SM, smOf, focus, st, plain, toV2 } = B;
    const r = b.footprint.map(fr.toLocal), LV = bLevels(B.doc.settings, b), g0 = Math.min(...r.map(p => this.H(p[0], p[1]))), base = g0 + LV.z0, Fz = (f: number) => LV.at(f) - LV.z0, Zb = (f: number) => base + Fz(f), sel = b.id === this.selected, dim = focus && !sel;
    const pc = this.paint ? paintColor(this.paint, b.floors) : null, pe = this.paint ? paintEdge(this.paint) : null;   // varaq uslubi (4–6) — sodda hajm, bitta rang
    const L = this.lk;   // 07.12 (R1): yangi sahna uslubi — ranglar keyin `restyle` da; bu yerda faqat deraza va Fasad materiali
    const roofK = shapeOf(b.roof), ru = roofUseOf(b), tinted = (!plain || this.fineMat) && st !== 'funksiya' && pc == null;
    const spec: WinSpec | null = this.facadeSpec(b);
    // geometrik fasad: deraza oʻyiqlari, romlar, balkonlar — faqat kamera atrofidagi binolarda (LOD), qolganlari teksturada
    const fn = st === 'funksiya' || (pc != null && !(this.paint === 'maket' && this.shotWin)) || (!!L?.simple && !this.fineMat), fine = !!L?.fine;   // 22.12: Nozikda tom zonalari, terrasa qoplamasi va toʻsigʻi ham chiziladi   // 08.12: Aksent ham — derazasiz, faqat qavat chiziqlari   // «Funksiya ranglari» — sodda hajm, faqat rang: oyna, balkon, quyosh himoyasi va geometrik fasad yoʻq
    const det = !fn && this.facadeEligible(b) && this.detIds.has(b.id);
    const bkS = this.blankOf(b);   // 22.12: shu binoning oynasiz toretslari (iz qirralari raqami)
    const part = (ring: XY[], z0: number, z1: number, color: number, kind: 'res' | 'shop' | 'glass' | null, _top = false, outline = false, forced = false) => {
      if (z1 - z0 < 1e-3) return;
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(ring.map(toV2)), { depth: z1 - z0, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, base + z0, 0);
      if (!forced && (b.mat || b.col) && tinted && kind !== 'shop') color = b.col ? wallColor(b) : matHex(L, b.mat!) ?? wallColor(b);   // 07.12: oʻz rangi (col) ustun
      const wall = new THREE.MeshLambertMaterial({ color: dim ? 0xf4f3f0 : color });   // tanlangan — oʻz rangida, koʻk kontur bilan (fasad koʻrinsin)
      const win = L?.win ?? this.shotWin;
      if (kind && spec && (!plain || win) && !fn) { wall.map = facadeTex(kind, spec, fh, MOD_W, aniso, win); wall.userData.winMap = wall.map; if (this.liteOn) wall.map = null; }
      // devorni geometrik fasad almashtiradi. 08.12: `visible = false` emas — u soya xaritasidan ham tushib qolardi va soyada deraza
      // teshiklari koʻrinardi (oyna soya tashlamaydi). Endi devor ekranga chizilmaydi, lekin soyani butun hajmdan tashlaydi.
      if (det && (kind === 'res' || kind === 'shop')) { wall.colorWrite = false; wall.depthWrite = false; wall.userData.shadowOnly = true; }
      const cap = new THREE.MeshLambertMaterial({ color: sel ? C.bldSel : pc != null ? color : dim || plain ? 0xf6f5f2 : st === 'funksiya' ? color : C.roof });
      // 07.12 (H2): tekis tom qoplamasi — zonalar alohida (quyosh, yashil, terrasa — tomzona.ts), qopqoq — tom rangi
      // 22.12: oynasiz torets — deraza teksturasisiz; pogʻona halqasi qirralari joylashuvi boʻyicha (core/ends.ts blankOn)
      const bk = kind === 'res' && bkS.size && (wall.map || wall.userData.winMap) ? new Set(ring.map((_, k) => k).filter(blankOn(r, bkS, ring))) : null;
      const blankW = bk?.size ? wall.clone() : null;
      if (blankW) { blankW.map = null; blankW.userData = {}; splitSides(g, ring, bk!); }
      const m = new THREE.Mesh(g, blankW ? [cap, wall, blankW] : [cap, wall]);
      m.castShadow = m.receiveShadow = true; m.userData.bid = b.id; this.world.add(m);
      if (sel) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ color: 0x2a6fb0, depthTest: false, transparent: true, opacity: 0.9 })); e.renderOrder = 30; this.world.add(e); }
      else if (outline) this.world.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), edgeMat()));
    };
    const edgeMat = () => pe ? new THREE.LineBasicMaterial({ color: pe.color, transparent: true, opacity: pe.opacity }) : new THREE.LineBasicMaterial({ color: st === 'minimal' ? 0x1d1d1b : C.edge, transparent: true, opacity: dim ? 0.18 : st === 'minimal' ? 0.9 : st === 'arctic' ? 0.22 : 0.5 });
    if (b.gen && (b.gen.kind === 'uy' || b.gen.kind === 'taunhaus')) {
      // past uylar — qiya tom bilan (kontekstdagi kabi); 31.10: material, tom turi, derazalar, eshik, ayvon, balkon (fasad qadami)
      const flatRoof = shapeOf(b.roof) === 'tekis';
      const objs = buildingMeshes([{ id: 0, rings: [r], h: LV.h, kind: flatRoof ? 'tekis' : 'house' }], this.H, new THREE.MeshLambertMaterial({ color: sel ? C.bldSel : pc != null ? pc : this.fineMat && !dim ? wallColor(b) : plain ? 0xffffff : (b.mat || b.col) && st !== 'funksiya' ? wallColor(b) : st === 'funksiya' ? this.zc(b.use) ?? C.bld : (USE_COL[b.use] ?? C.bld) }), new THREE.MeshLambertMaterial({ color: plain ? 0xf1efea : b.roof === 'yashil' ? 0x93b873 : b.roof === 'quyosh' ? 0x4c5866 : 0xc98f7a, side: THREE.DoubleSide }), new THREE.LineBasicMaterial({ color: C.edge, transparent: true, opacity: 0.45 }));
      objs.forEach(o => { o.userData.bid = b.id; o.castShadow = o.receiveShadow = true; this.world.add(o); });
      if (!dim && st !== 'funksiya' && pc == null && (!L?.simple || L.fine)) { const hd = houseDetail(b, r, Math.min(...r.map(p => this.H(p[0], p[1]))), fh, doc.buildings.filter(o => o !== b && o.gen && (o.gen.kind === 'uy' || o.gen.kind === 'taunhaus')).map(o => o.footprint.map(fr.toLocal)), plain); if (hd) { hd.userData.bid = b.id; this.world.add(hd); } }
      return;
    }
    const nr = Math.min(b.nonRes, b.floors - (b.gen?.kind === 'stilobat' ? 0 : 1));
    const parking = b.gen?.kind === 'stilobat' && b.use === 'avtoturargoh', office = b.use === 'ofis' || b.use === 'mehmonxona';
    const baseC = pc != null ? pc : dim ? 0xebe9e4 : plain ? (st === 'minimal' ? 0xe6e6e6 : 0xf0eee9) : st === 'funksiya' ? tint(BASE_COL[b.use] ?? 0x9c7b6e, 0.15) : BASE_COL[b.use] ?? 0x9c7b6e;
    const topC = pc != null ? pc : dim ? 0xf4f3f0 : this.fineMat ? wallColor({}) : plain ? 0xffffff : st === 'funksiya' ? this.zc(b.use) ?? C.bld : L?.mat ? matHex(L, 'suvoq')! : USE_COL[b.use] ?? C.bld;   // Fasad: materialsiz bino — suvoq
    // 10.12: tom ichidagi qavatlar — devor fTop gacha, qolgan qavatlar tik nishabli tom (yoki mansarda) ichida;
    // qiya tizma — devor lo qavatgacha, undan yuqorisi qiya karnizli prizma (slantRidge)
    const tzm = isSlant(b.slant) && (b.slant.mode === 'tizma' || b.slant.mode === 'siniq') && roofK === 'tekis', rg = tzm ? slantRidge(r, b.floors, b.slant!, f => Zb(f), slantCenter(doc.buildings, b, fr.toLocal), 40, slantSharedOf(doc.buildings, b, fr.toLocal), MOD_W) : null;
    const rf = roofK === 'tekis' ? 0 : roofFloors(b), tz = rg ? Math.max(1, Math.min(b.floors - 1, b.slant!.lo)) : 0;   // 11.12: botiq (burchak) seksiya tizmada — toʻliq balandlik + oʻz ikki nishabli tomi
    const fTop = tz || b.floors - rf;
    const tiers = fTop < b.floors ? TP[bi].filter(t => t.f0 < fTop).map(t => ({ ...t, f1: Math.min(t.f1, fTop) })) : TP[bi], last = tiers[tiers.length - 1];
    // yuqori qavatlar (penthaus) — oʻz materiali: tf dan yuqorisi
    const ntop = tinted && b.topMat ? Math.max(1, Math.min(3, b.topMat.f ?? 2)) : 0, tf = ntop ? Math.max(nr, fTop - ntop) : Infinity, hiC = ntop ? matHex(L, b.topMat!.mat) ?? wallColor({ mat: b.topMat!.mat }) : 0;
    // 08.12: pastki qavatlar (asos, podium) — oʻz materiali; faqat material ranglarini koʻrsatadigan uslublarda (tinted)
    const nb = tinted && b.base ? baseFloors(b) : 0, loC = nb ? matHex(L, b.base!.mat) ?? wallColor({ mat: b.base!.mat }) : 0;
    tiers.forEach((t, ti) => {
      const up = ti > 0;   // yuqori pogʻonalar — toʻliq kontur bilan
      const seg = (f0: number, f1: number, c: number, kind: 'res' | 'shop' | 'glass' | null, top: boolean) => {
        if (f1 <= f0) return;
        const hi = (a: number, z: number, tp: boolean) => { if (z <= a) return; if (tf < z) { const m = Math.max(a, tf); if (m > a) part(t.ring, Fz(a), Fz(m), c, kind, false, up); part(t.ring, Fz(m), Fz(z), hiC, kind === 'res' ? 'glass' : kind, tp, true, true); } else part(t.ring, Fz(a), Fz(z), c, kind, tp, up); };
        if (nb > f0) { const m = Math.min(f1, nb); part(t.ring, Fz(f0), Fz(m), loC, kind, top && m >= f1, up, true); if (m < f1) hi(m, f1, top); }
        else hi(f0, f1, top);
      };
      if (t.f0 < nr) seg(t.f0, Math.min(t.f1, nr), baseC, parking ? null : 'shop', t === last && t.f1 <= nr);
      if (t.f1 > nr) seg(Math.max(t.f0, nr), t.f1, topC, b.hall ? null : office ? 'glass' : 'res', t === last);   // katta oraliqli zal (ombor) — derazasiz devor
    });
    // «Funksiya ranglari»: har qavat chegarasida chiziq — qayerda nechanchi qavat ekani oson koʻrinsin (seksiyalar choki — avvalgidek)
    const fl = (st === 'funksiya' || this.paint === 'qavatlilik' || !!L) && !dim;   // 08.12 (egasi): qavat chiziqlari — barcha yangi uslublarda
    { const k = smOf.get(b.id)!, f1 = tiers[0]?.f1 ?? b.floors, A = this.lk?.fine ? { ...P3[bi], top: Zb(f1) } : P3[bi], bands = fl ? Array.from({ length: Math.max(0, f1 - 1) }, (_, i) => Zb(i + 1)) : (nr > 0 && nr < f1 ? [Zb(nr)] : []), segs = seamEdges(A, SM[k], bands);
      const zc = fTop < b.floors ? Zb(fTop) : Infinity, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(segs.flatMap(([x, y, z]) => [x, Math.min(z, zc), -y]), 3));   // tom ichidagi qavatlar / tizma — chok chiziqlari devor tepasigacha
      this.world.add(new THREE.LineSegments(g, edgeMat()));
      // yuqori pogʻonalar (chekinishlar) — har qavat konturi
      if (fl) for (const t of tiers.slice(1)) { const v: number[] = []; for (let f = t.f0 + 1; f < t.f1; f++) { const z = Zb(f); for (let i = 0; i < t.ring.length; i++) { const p = t.ring[i], q = t.ring[(i + 1) % t.ring.length]; v.push(p[0], z, -p[1], q[0], z, -q[1]); } }
        if (v.length) { const gt = new THREE.BufferGeometry(); gt.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); this.world.add(new THREE.LineSegments(gt, edgeMat())); } } }
    const shared = (ti: number, k: number) => ti === 0 && SM[smOf.get(b.id)!].edgeTop[k] >= Zb(tiers[0].f1) - 0.05;
    // quyosh himoyasi
    const tiersF = ntop ? tiers.filter(t => t.f0 < tf).map(t => ({ ...t, f1: Math.min(t.f1, tf) })) : tiers;   // penthaus qavatlarida — balkon/geometrik fasad yoʻq (katta oynalar)
    if (b.shade && !dim && !fn) this.shading(b.shade, tiersF, nr, Zb, fh, shared, st === 'minimal' || plain ? 0xe9e7e2 : 0xd9d4ca);
    // balkonlar (turar qavatlarda, 2-qavatdan)
    const bkT = bkS.size ? tiersF.map(t => blankOn(r, bkS, t.ring)) : null, blankT = (ti: number, k: number) => !!bkT?.[ti](k);
    if (det) this.facadeGeo(b, tiersF, nr, Zb, fh, shared, spec!, parking, baseC, topC, P3.filter((_, i) => i !== bi), blankT);
    else if (b.bal && !dim && !office && !parking && !fn) this.balconies(b.bal, tiersF, Math.max(nr, 1), Zb, fh, (ti, k) => shared(ti, k) || blankT(ti, k), plain, b.balPat, strSeed(b.id));
    const topZ = Zb(last?.f1 ?? fTop);
    // 10.12 (core/slant.ts): qiya kesilgan hajm — qiya rejimda pogʻonalar ustida pona (qiya tom + yon devorlar), pogʻona rejimida terrasalar
    const cov = ru.terr > ru.green ? 'terr' : 'green';
    const terrC0 = dim ? 0xf1efea : plain ? 0xeef0ea : pc != null ? pc : ru.terr > ru.green ? 0xd9cdb8 : ru.gt === 'intensiv' ? 0x7fae63 : 0x9cc27f;
    if (tz && rg) {   // qiya tizma (Krøyers Plads)
      if (rg) {
        const mk = (a: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a.flatMap((_x, i, q) => i % 3 === 0 ? [q[i], q[i + 2], -q[i + 1]] : []), 3)); g.computeVertexNormals(); return g; };
        const gw = mk(rg.walls), wc = dim ? 0xf4f3f0 : ((b.mat || b.col) && tinted) ? (b.col ? wallColor(b) : matHex(L, b.mat!) ?? wallColor(b)) : topC;
        const wT = !plain && st !== 'funksiya' && pc == null && !dim && tinted && b.mat ? matTexture(b.mat, wc, aniso)?.t : undefined;   // 11.12: devor materiali teksturasi (pastki fasad bilan bir xil)
        if (wT) { const w = gw.getAttribute('position').array as Float32Array, uv: number[] = []; for (let i = 0; i < w.length; i += 9) { const zx = Math.abs(w[i + 3] - w[i]) + Math.abs(w[i + 6] - w[i]) < Math.abs(w[i + 5] - w[i + 2]) + Math.abs(w[i + 8] - w[i + 2]); for (let k = 0; k < 9; k += 3) uv.push(zx ? w[i + k + 2] : w[i + k], w[i + k + 1]); } gw.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); }
        const mw = new THREE.Mesh(gw, new THREE.MeshLambertMaterial(wT ? { map: wT, side: THREE.DoubleSide } : { color: wc, side: THREE.DoubleSide })); mw.castShadow = mw.receiveShadow = true; mw.userData.bid = b.id; mw.userData.gable = true; this.world.add(mw);   // gable — «Nozik» oʻz derazalarini chizadi (nozik.ts)
        this.world.add(new THREE.LineSegments(new THREE.EdgesGeometry(gw, 20), edgeMat()));
        if (rg.bands.length && spec && (!plain || L?.win) && !fn && !dim) {   // 11.12: lo dan yuqori devorda ham derazalar — toʻliq modul va qavat (qiyalik kesmaydi)
          const fq: number[] = [], gq: number[] = [], B = rg.bands, mid = b.mat ?? 'suvoq', light = mid === 'gisht' || mid === 'terrakota' || mid === 'yogoch' || mid === 'koshin';
          const ww = Math.min(spec.w * MOD_W, MOD_W - 0.3), sill = spec.sill, head = Math.min(spec.head, fh - 0.15);
          for (let i = 0; i < B.length; i += 6) { const [ax, ay, bx, by, za] = B.slice(i, i + 6), ux = Math.abs(bx - ax) > Math.abs(by - ay), ua = ux ? ax : ay, ub = ux ? bx : by, lo = Math.min(ua, ub), hi = Math.max(ua, ub);
            for (let j = Math.ceil(lo / MOD_W - 1e-6); (j + 1) * MOD_W <= hi + 1e-6; j++) {
              const t = ((j + 0.5) * MOD_W - ua) / (ub - ua), cx = ax + (bx - ax) * t, cy = ay + (by - ay) * t, L2 = Math.hypot(bx - ax, by - ay), ex = (bx - ax) / L2, ey = (by - ay) / L2, k = Math.abs(L2 / (ub - ua));
              const Q = (arr: number[], hw: number, z0: number, z1: number) => { const p0 = [cx - ex * hw * k, cy - ey * hw * k], p1 = [cx + ex * hw * k, cy + ey * hw * k]; arr.push(p0[0], z0, -p0[1], p1[0], z0, -p1[1], p1[0], z1, -p1[1], p0[0], z0, -p0[1], p1[0], z1, -p1[1], p0[0], z1, -p0[1]); };
              Q(fq, ww / 2 + 0.08, za + sill - 0.08, za + head + 0.08); Q(gq, ww / 2 - 0.04, za + sill + 0.04, za + head - 0.04);
            } }
          for (const [a, col, o] of [[fq, light ? 0xf1e6dc : 0x43484e, -2], [gq, 0x86a0b0, -4]] as [number[], number, number][]) if (a.length) {
            const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals();
            const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: o, polygonOffsetUnits: o * 2 })); m.receiveShadow = true; m.userData.bid = b.id; this.world.add(m);
          }
        }
        const gr2 = mk(rg.roof), rv = Array.from(gr2.getAttribute('position').array as Float32Array);
        const tl = !plain && st !== 'funksiya' && pc == null && !dim && this.detail, rc = pc != null ? pc : dim ? 0xf1efea : plain ? 0xf3f1ec : this.album ? 0x9a948c : 0x6f6a66;
        if (tl) gr2.setAttribute('uv', new THREE.Float32BufferAttribute(roofUV(rv), 2));
        const mr = new THREE.Mesh(gr2, new THREE.MeshLambertMaterial(tl ? { map: tileTexture(rc, aniso), side: THREE.DoubleSide } : { color: rc, side: THREE.DoubleSide })); mr.castShadow = mr.receiveShadow = true; mr.userData.bid = b.id; this.world.add(mr);
        this.world.add(new THREE.LineSegments(new THREE.EdgesGeometry(gr2, 20), edgeMat()));
        if (!fn && !dim) this.skylights(rv, fh, b.id, undefined, undefined, b.roofWin === 'dormer' ? { wall: wc, roof: rc } : undefined);
      }
    }
    if (!tz && !isSlant(b.slant) && roofK === 'tekis' && tiers.length > 1 && (!fn || fine) && (ru.green > 0 || ru.terr > 0)) for (const t of tiers.slice(0, -1)) {   // oddiy cheginish ham — terrasa qoplamasi
      const g = new THREE.ShapeGeometry(new THREE.Shape(t.ring.map(toV2))); g.rotateX(-Math.PI / 2); g.translate(0, Zb(t.f1) + 0.04, 0);
      const mz = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: terrC0 })); mz.receiveShadow = true; mz.userData.bid = b.id; mz.userData.cover = cov; this.world.add(mz);
    }
    // terrasada daraxtlar: intensiv yashil yoki pogʻonali qiya kesish
    if (!tz && roofK === 'tekis' && tiers.length > 1 && (!fn || fine) && !dim && ((ru.green > 0 && ru.gt === 'intensiv') || (isSlant(b.slant) && b.slant.mode === 'pogona') || (isSlant(b.slant) && !!b.slant.corner)) && ru.green > 0) this.terraceTrees(tiers, Zb, b.id);
    // 11.12 (egasi: «terrasada odam tushib ketmasligi uchun toʻsiq»): pogʻona terrasalari — shisha toʻsiq 1,2 m; qiya tekislik yurilmaydi (ekstensiv yashil yoki tom qoplamasi)
    if (!tz && roofK === 'tekis' && tiers.length > 1 && (!fn || fine) && !dim && !(isSlant(b.slant) && b.slant.mode === 'qiya') && (isSlant(b.slant) || ru.terr > 0 || ru.green > 0)) this.terraceRails(tiers, Zb, b.id, Math.max(1.2, isRail(b.rail) ? b.rail.h : 0));
    if (!tz && isSlant(b.slant) && roofK === 'tekis' && tiers.length > 1) {
      const terrC = dim ? 0xf1efea : plain ? 0xeef0ea : pc != null ? pc : ru.terr > ru.green ? 0xd9cdb8 : ru.gt === 'intensiv' ? 0x7fae63 : 0x9cc27f;
      const wg = b.slant.mode === 'qiya' ? slantWedge(r, b.floors, b.slant, f => Zb(f), slantCenter(doc.buildings, b, fr.toLocal), slantSharedOf(doc.buildings, b, fr.toLocal)) : null;
      if (wg) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wg.tris.flatMap((_x, i, a) => i % 3 === 0 ? [a[i], a[i + 2] + 0.03, -a[i + 1]] : []), 3)); g.computeVertexNormals();
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: ru.green > 0 || ru.terr > 0 ? terrC : dim || plain ? 0xf1efea : 0x8c939a, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
        m.castShadow = m.receiveShadow = true; m.userData.bid = b.id; if (ru.green > 0 || ru.terr > 0) m.userData.cover = cov; this.world.add(m);
        const qe = new THREE.LineSegments(new THREE.EdgesGeometry(g, 20), edgeMat()); m.userData.wedge = qe.userData.wedge = true; this.world.add(qe);   // belgilar — «Nozik» uchun: yuza ostidagi pogʻonalar chizilmaydi
        if (wg.walls.length) {
          const gw = new THREE.BufferGeometry(); gw.setAttribute('position', new THREE.Float32BufferAttribute(wg.walls.flatMap((_x, i, a) => i % 3 === 0 ? [a[i], a[i + 2], -a[i + 1]] : []), 3)); gw.computeVertexNormals();
          const wc = dim ? 0xf4f3f0 : ((b.mat || b.col) && (!plain || this.fineMat) && st !== 'funksiya') ? wallColor(b) : topC;
          const mw = new THREE.Mesh(gw, new THREE.MeshLambertMaterial({ color: wc, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); mw.castShadow = true; mw.userData.bid = b.id; this.world.add(mw);
          const we = new THREE.LineSegments(new THREE.EdgesGeometry(gw, 20), edgeMat()); mw.userData.wedgeWall = we.userData.wedgeWall = true; this.world.add(we);
        }
      } else if (!fn || fine) for (const t of tiers.slice(0, -1)) {   // pogʻona: har terrasa — yashil yoki taxta qoplama (yuqori pogʻona qolganini yopadi)
        const g = new THREE.ShapeGeometry(new THREE.Shape(t.ring.map(toV2))); g.rotateX(-Math.PI / 2); g.translate(0, Zb(t.f1) + 0.04, 0);
        const mz = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: terrC })); mz.receiveShadow = true; mz.userData.bid = b.id; mz.userData.cover = cov; this.world.add(mz);
      }
    }
    if (tzm && !rg && last) {   // tizmadagi burchak seksiya — dominanta: toʻliq balandlik, ikki nishabli tom (tizmalar qoʻshnilar bilan bir uslubda)
      const pr = roofParts(last.ring, 'ikki', 6), wc0 = dim ? 0xf4f3f0 : ((b.mat || b.col) && tinted) ? (b.col ? wallColor(b) : matHex(L, b.mat!) ?? wallColor(b)) : topC;
      if (pr) { const v: number[] = [], w: number[] = []; for (const q of pr) { for (let i = 0; i < q.tris.length; i += 3) v.push(q.tris[i], topZ + q.tris[i + 2], -q.tris[i + 1]); for (let i = 0; i < q.walls.length; i += 3) w.push(q.walls[i], topZ + q.walls[i + 2], -q.walls[i + 1]); }
        const tl = !plain && st !== 'funksiya' && pc == null && !dim && this.detail, rc = pc != null ? pc : dim ? 0xf1efea : plain ? 0xf3f1ec : this.album ? 0x9a948c : 0x6f6a66;
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); if (tl) g.setAttribute('uv', new THREE.Float32BufferAttribute(roofUV(v), 2));
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial(tl ? { map: tileTexture(rc, aniso), side: THREE.DoubleSide } : { color: rc, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.userData.bid = b.id; m.userData.pitch = { y: topZ, ring: last.ring }; this.world.add(m);
        const te = new THREE.LineSegments(new THREE.EdgesGeometry(g, 20), edgeMat()); te.userData.pitch = m.userData.pitch; this.world.add(te);
        if (w.length) { const gw = new THREE.BufferGeometry(); gw.setAttribute('position', new THREE.Float32BufferAttribute(w, 3)); gw.computeVertexNormals(); const wc = dim ? 0xf4f3f0 : ((b.mat || b.col) && tinted) ? (b.col ? wallColor(b) : matHex(L, b.mat!) ?? wallColor(b)) : topC; const mw = new THREE.Mesh(gw, new THREE.MeshLambertMaterial({ color: wc, side: THREE.DoubleSide })); mw.castShadow = true; mw.userData.bid = b.id; mw.userData.front = true; this.world.add(mw); }
        if (!fn && !dim) this.skylights(v, fh, b.id, undefined, undefined, b.roofWin === 'dormer' ? { wall: wc0, roof: rc } : undefined); }
    }
    if (roofK === 'ikki' || roofK === 'tort' || roofK === 'bir' || roofK === 'mansard') {
      const mz = roofK === 'mansard' && b.mStyle === 'zamonaviy', wcM = dim ? 0xf4f3f0 : (b.mat || b.col) && tinted ? (b.col ? wallColor(b) : matHex(L, b.mat!) ?? wallColor(b)) : topC;   // 11.12: zamonaviy mansarda
      const gr = rf || b.eave || mz ? undefined : B.GR.get(b.id), parts = gr ? [gr] : rf ? roofParts(last.ring, roofK, roofRise(rf, fh, roofK), mz) : roofParts(last.ring, roofK, undefined, mz);
      if (parts) {
        const v: number[] = [], w: number[] = [];
        for (const pr of parts) { for (let i = 0; i < pr.tris.length; i += 3) v.push(pr.tris[i], topZ + pr.tris[i + 2], -pr.tris[i + 1]); for (let i = 0; i < pr.walls.length; i += 3) w.push(pr.walls[i], topZ + pr.walls[i + 2], -pr.walls[i + 1]); }
        // 11.12: karniz chiqishi — tom yuzasi devordan e m tashqariga, oʻsha nishabda pastroqdan boshlanadi; frontonlar devor tekisligida qoladi
        const e = b.eave ?? 0; let cheti = last.ring;
        if (e > 0) {
          const h0 = Math.max(0, ...parts.map(q => q.h)); let tg = 0;
          for (const pr of parts) for (let i = 0; i < pr.tris.length; i += 9) { const ax = pr.tris[i + 3] - pr.tris[i], ay = pr.tris[i + 4] - pr.tris[i + 1], az = pr.tris[i + 5] - pr.tris[i + 2], bx = pr.tris[i + 6] - pr.tris[i], by = pr.tris[i + 7] - pr.tris[i + 1], bz = pr.tris[i + 8] - pr.tris[i + 2]; const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, nl = Math.hypot(nx, ny, nz) || 1; const c = Math.abs(nz) / nl; if (c < 0.995 && c > 0.05) tg = Math.max(tg, Math.sqrt(1 - c * c) / c); }
          const big = eaveRing(last.ring, e);
          const p2 = big && tg > 0 ? roofParts(big, roofK, h0 + e * Math.min(tg, 3), mz) : null;
          if (p2) { v.length = 0; cheti = big!; const dz = e * Math.min(tg, 3); for (const pr of p2) for (let i = 0; i < pr.tris.length; i += 3) v.push(pr.tris[i], topZ - dz + pr.tris[i + 2], -pr.tris[i + 1]); }
        }
        // tom rangi uslubga koʻra: Albom — xira terrakota, Rangli — toʻyingan, Arctic/Minimal — oq, Funksiya — zona rangi
        const rc = pc != null ? pc : dim ? 0xf1efea : plain ? 0xf3f1ec : st === 'funksiya' ? tint(this.zc(b.use) ?? C.bld, 0.35) : mz ? (this.album ? 0x6e6a66 : 0x4a4541) : roofK === 'mansard' ? (this.album ? 0x9aa0a6 : 0x5e666e) : this.album ? 0xcfb2a3 : 0xb9765c;   // mansarda — shifer/rux (kulrang)
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
        const tiles = !plain && st !== 'funksiya' && pc == null && !dim && this.detail;
        if (tiles) g.setAttribute('uv', new THREE.Float32BufferAttribute(roofUV(v), 2));
        const mzT = mz && tiles ? matTexture(b.mat ?? 'suvoq', wcM, aniso)?.t : undefined;
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial(tiles ? { map: tileTexture(rc, aniso), side: THREE.DoubleSide } : { color: rc, side: THREE.DoubleSide }));
        m.castShadow = m.receiveShadow = true; m.userData.bid = b.id; m.userData.pitch = { y: topZ, ring: cheti }; this.world.add(m);   // pitch — «Nozik»: tom cheti va boshlanish sathi (nozik.ts)
        const nSky = this.world.children.length;
        if (rf && !fn && !dim && mz) this.boxDormers(v, fh, b.id, topZ, rf, rc);   // zamonaviy: koʻcha/hovli qiyaligida baland quti-dormerlar; toretsda deraza yoʻq (egasi)
        else if (rf && !fn && !dim) this.skylights(v, fh, b.id, topZ, rf, b.roofWin === 'dormer' ? { wall: (b.mat || b.col) && tinted ? (b.col ? wallColor(b) : matHex(L, b.mat!) ?? wallColor(b)) : topC, roof: rc } : undefined);   // tom ichidagi qavatlar — tom derazalari
        // 07.12 (T3): qiya tomda quyosh paneli — janubga qaragan qiyaliklarda; 22.12 (egasi): rasm emas — hajmli modullar, tomga parallel
        if ((tiles || (fine && !dim && pc == null)) && ru.pv > 0) {
          const zup = (q: ArrayLike<number>) => { const o: number[] = []; for (let i = 0; i < q.length; i += 3) o.push(q[i], -q[i + 2], q[i + 1]); return o; };
          const obst = this.world.children.slice(nSky).flatMap(o => ((o as THREE.Mesh).isMesh ? zup((o as THREE.Mesh).geometry.attributes.position.array) : []));   // tom derazalari, dormerlar
          this.pvPanels(pvSlope(zup(v), obst, ru.pv), 0, b.id, false, plain);
        }
        const te = new THREE.LineSegments(new THREE.EdgesGeometry(g, 20), new THREE.LineBasicMaterial({ color: st === 'minimal' ? 0x1d1d1b : C.edge, transparent: true, opacity: dim ? 0.18 : 0.45 })); te.userData.pitch = m.userData.pitch; this.world.add(te);
        if (w.length) {
          const gw = new THREE.BufferGeometry(); gw.setAttribute('position', new THREE.Float32BufferAttribute(w, 3)); gw.computeVertexNormals();
          const wc = dim ? 0xf4f3f0 : ((b.mat || b.col) && (!plain || this.fineMat) && st !== 'funksiya') ? wallColor(b) : topC;
          if (mzT) { const uv: number[] = []; for (let i = 0; i < w.length; i += 9) { const ax = w[i + 3] - w[i], az = w[i + 5] - w[i + 2], bx = w[i + 6] - w[i], bz = w[i + 8] - w[i + 2], zx = Math.abs(ax) + Math.abs(bx) < Math.abs(az) + Math.abs(bz); for (let k = 0; k < 9; k += 3) uv.push(zx ? w[i + k + 2] : w[i + k], w[i + k + 1]); } gw.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); }
          const mw = new THREE.Mesh(gw, new THREE.MeshLambertMaterial(mzT ? { map: mzT, side: THREE.DoubleSide } : { color: wc, side: THREE.DoubleSide })); mw.castShadow = true; mw.userData.bid = b.id; mw.userData.front = true; this.world.add(mw);
        }
      }
    } else if (!tz && (b.parapet || isRail(b.rail))) {
      // parapet: tom chetidagi devorcha (qoʻshni seksiya bilan umumiy chokda — yoʻq)
      const ring = last.ring, n = ring.length, ccw = signedArea(ring) > 0, v: number[] = [], th = 0.25, ph = b.parapet ?? 0;
      // 07.12 (T1): parapet ustidagi toʻsiq — panjara (ustunlar + tutqich), shisha yoki sport toʻri
      if (isRail(b.rail) && !dim) {
        const rl = b.rail, z0 = topZ + ph, z1 = z0 + rl.h, ln: number[] = [], qd: number[] = [], step = rl.t === 'tor' ? 0.5 : 1.5;
        for (let k = 0; k < n; k++) {
          if (shared(tiers.length - 1, k)) continue;
          const a2 = ring[k], b2 = ring[(k + 1) % n], L = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]) || 1, ux = (b2[0] - a2[0]) / L, uy = (b2[1] - a2[1]) / L;
          const nx = (ccw ? 1 : -1) * -uy * 0.12, ny = (ccw ? 1 : -1) * ux * 0.12, P = (t: number): XY => [a2[0] + ux * t + nx, a2[1] + uy * t + ny];
          const A = P(0), Bp = P(L);
          ln.push(A[0], z1, -A[1], Bp[0], z1, -Bp[1]);
          for (let t = 0; t <= L + 1e-6; t += Math.min(step, L)) { const q = P(Math.min(t, L)); ln.push(q[0], z0, -q[1], q[0], z1, -q[1]); }
          if (rl.t === 'tor') for (let z = z0 + 0.5; z < z1 - 1e-6; z += 0.5) ln.push(A[0], z, -A[1], Bp[0], z, -Bp[1]);
          if (rl.t !== 'metall') qd.push(A[0], z0, -A[1], Bp[0], z0, -Bp[1], Bp[0], z1, -Bp[1], A[0], z0, -A[1], Bp[0], z1, -Bp[1], A[0], z1, -A[1]);
        }
        if (ln.length) { const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(ln, 3)); const ml = new THREE.LineSegments(gl, new THREE.LineBasicMaterial({ color: plain ? 0x9a9792 : 0x4a4e53, transparent: true, opacity: rl.t === 'tor' ? 0.55 : 0.9 })); ml.userData.bid = b.id; ml.userData.terrRail = true; this.world.add(ml); }
        if (qd.length) { const gq = new THREE.BufferGeometry(); gq.setAttribute('position', new THREE.Float32BufferAttribute(qd, 3)); gq.computeVertexNormals(); const mq = new THREE.Mesh(gq, new THREE.MeshPhongMaterial({ color: rl.t === 'shisha' ? 0xcfe0ea : 0x8a8f95, transparent: true, opacity: rl.t === 'shisha' ? 0.35 : 0.12, depthWrite: false, side: THREE.DoubleSide })); mq.renderOrder = 12; mq.userData.bid = b.id; this.world.add(mq); }
      }
      for (let k = 0; k < n && ph > 0; k++) {
        if (shared(tiers.length - 1, k)) continue;
        const a2 = ring[k], b2 = ring[(k + 1) % n], L = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]) || 1, nx = (ccw ? -1 : 1) * -(b2[1] - a2[1]) / L * th, ny = (ccw ? -1 : 1) * (b2[0] - a2[0]) / L * th;
        const ai: XY = [a2[0] - nx, a2[1] - ny], bi2: XY = [b2[0] - nx, b2[1] - ny];
        const quad = (p: XY, q: XY, z0: number, z1: number) => { v.push(p[0], z0, -p[1], q[0], z0, -q[1], q[0], z1, -q[1], p[0], z0, -p[1], q[0], z1, -q[1], p[0], z1, -p[1]); };
        quad(a2, b2, topZ, topZ + ph); quad(bi2, ai, topZ, topZ + ph);
        v.push(a2[0], topZ + ph, -a2[1], b2[0], topZ + ph, -b2[1], bi2[0], topZ + ph, -bi2[1], a2[0], topZ + ph, -a2[1], bi2[0], topZ + ph, -bi2[1], ai[0], topZ + ph, -ai[1]);
      }
      if (v.length) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: this.fineMat && !dim ? wallColor(b) : sel ? C.bldSel : dim || plain ? 0xf6f5f2 : C.roof, side: THREE.DoubleSide })); m.castShadow = true; m.userData.bid = b.id; m.userData.parapet = { ring, th, y0: topZ, y1: topZ + ph, on: ring.map((_q, k) => !shared(tiers.length - 1, k)) }; this.world.add(m);   // parapet — «Nozik» chetlarini shundan chizadi
      }
    }
    // 07.12 (T2): tom ustqurmalari (zina chiqishi, lift mashina xonasi) — tekis tomda, oddiy kubik
    if (roofK === 'tekis' && (!fn || !!L?.fine) && !isSlant(b.slant)) for (const x of B.RB.get(b.id) ?? []) {   // 10.12: qiya kesilgan hajmda ustqurmalar — koʻrsatilmaydi (zina chiqishi yuqori pogʻonaga koʻchishi kerak)
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(x.ring.map(toV2)), { depth: x.h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, topZ, 0);
      const c = dim ? 0xf1efea : plain ? 0xf6f5f2 : pc != null ? pc : tint(topC, 0.18);
      const m = new THREE.Mesh(g, [new THREE.MeshLambertMaterial({ color: dim || plain ? 0xf6f5f2 : C.roof }), new THREE.MeshLambertMaterial({ color: c })]);
      m.castShadow = m.receiveShadow = true; m.userData.bid = b.id; m.userData.roofBox = x.kind; this.world.add(m);
      this.world.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), edgeMat()));
    }
    // 07.12 (H2): tom zonalari — terrasa, yashil, quyosh tasmalari (boʻsh qismdagi ulushlarga mutanosib), chekka zona ichida
    if (roofK === 'tekis' && !tz && !(isSlant(b.slant) && b.slant.mode === 'qiya' && tiers.length > 1) && (!fn || fine) && !dim && pc == null && (ru.pv > 0 || ru.green > 0 || ru.terr > 0)) {
      const Z = roofZones(last.ring, ru), zc = { terr: plain ? 0xefebe4 : 0xd9cdb8, green: plain ? 0xe6ece0 : ru.gt === 'intensiv' ? 0x7fae63 : 0x9cc27f };
      this.pvPanels(pvFlat(Z.pv, last.ring, isSlant(b.slant) ? [] : (B.RB.get(b.id) ?? []).map(x => x.ring), ROOF_EDGE), topZ, b.id, true, plain);   // 22.12 (egasi): rasm emas — janubga qaragan qiya qatorlar
      for (const k of ['terr', 'green'] as const) for (const zr of Z[k]) {
        if (zr.length < 3) continue;
        const g = new THREE.ShapeGeometry(new THREE.Shape(zr.map(toV2))); g.rotateX(-Math.PI / 2); g.translate(0, topZ + 0.05, 0);
        const mz = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: zc[k] }));
        mz.receiveShadow = true; mz.userData.bid = b.id; mz.userData.roofZone = k; this.world.add(mz);
      }
    }
    // tanlangan qavat — yarim shaffof qatlam
    if (sel && this.selFloor != null && this.selFloor >= 1 && this.selFloor <= b.floors) {
      const f = this.selFloor, t = tiers.find(x => f > x.f0 && f <= x.f1) ?? last;
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(t.ring.map(toV2)), { depth: fh - 0.1, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.scale(1.004, 1, 1.004); g.translate(0, base + (f - 1) * fh + 0.05, 0);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x2a6fb0, transparent: true, opacity: 0.45, depthWrite: false })); m.renderOrder = 20; this.world.add(m);
      this.world.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0x2a6fb0 })));
    }
  }

  /**
   * Cheklovlar (02.11): qurib boʻlmaydigan joy — toʻq kulrang shtrix; SMZ — sinf rangidagi uzuq kontur va siyrak shtrix;
   * obyekt konturi; ELU — oʻq chizigʻi. Buziladigan / koʻchiriladigan — faqat uzuq kontur. Tanlangan — koʻk.
   */
  private drawLimits(doc: Project, fr: ReturnType<typeof frame>): void {
    const ls = doc.limits ?? []; if (!ls.length) return;
    const z = limitZones(doc), SZZC: Record<string, number> = { I: 0x8e2f2f, II: 0xb0443a, III: 0xc8682c, IV: 0xb8901c, V: 0x6f8f3a }, plain = this.style === 'arctic' || this.style === 'minimal';
    // 09.12 (egasi): tanlangan cheklov — sahna qorongʻulashadi, qolgan cheklovlar xira, tanlangani va buferi koʻk (drawLimitFocus)
    const selL = this.inShot ? undefined : ls.find(l => l.id === this.selLimit), dim = !!selL, DIM = 0xbdb9b0, DIM_O = 0.35, ACC = LIM_ACC;
    const segs = (list: [XY, XY][], color: number, lift: number, order: number, op = 1) => {
      if (!list.length) return; const v: number[] = [];
      for (const [a, b] of list) v.push(a[0], this.H(a[0], a[1]) + lift, -a[1], b[0], this.H(b[0], b[1]) + lift, -b[1]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: op < 1, opacity: op })); m.renderOrder = order; m.userData.layer = 2; m.userData.limit = true; this.world.add(m);
    };
    const dashed = (r: XY[], color: number, lift: number, order: number, closed = true, d = 3, op = 1) => {
      const l = line(densify(r, 6, closed), color, lift, closed, order, this.H); (l.material as THREE.Material).dispose();
      l.material = new THREE.LineDashedMaterial({ color, dashSize: d, gapSize: d * 0.7, transparent: op < 1, opacity: op }); l.computeLineDistances(); l.userData.layer = 2; l.userData.limit = true; this.world.add(l);
    };
    for (const s of z.soft) {
      const me = !!selL && s.id === selL.id, c = me ? ACC : dim ? DIM : plain ? 0x8a8780 : s.kind === 'temiryol' ? 0x7a5c99 : SZZC[s.cls ?? 'IV'] ?? 0xb8901c, op = dim && !me ? DIM_O : 1;
      segs(hatchSegs([s.rings], me ? 6 : 9, -45), c, 0.46, me ? 7.95 : 7.6, op);
      s.rings.forEach(r => dashed(r, c, 0.5, me ? 7.96 : 7.8, true, 3, op));
    }
    // 04.11: suvni muhofaza qilish zonasi — koʻk uzuq kontur (SMZ emas, shtrixsiz)
    for (const w of z.water) { const o = dim && w.id !== selL!.id; w.rings.forEach(r => dashed(r, o ? DIM : plain ? 0x8a8780 : 0x2f7fb5, 0.5, 7.8, true, 3, o ? DIM_O : 1)); }
    // 06.11 (c65): qabristondan 100 m — turar joy, jamoat binolari, dam olish zonalari (VM 101, 50-band); SMZ ≥ 100 m boʻlsa ustma-ust — chizilmaydi
    for (const q of z.qab) if (q.smz < q.m) q.rings.forEach(r => dashed(r, dim ? DIM : plain ? 0x6a6a6a : 0x5b4a6e, 0.52, 7.85, true, 5, dim ? DIM_O : 1));
    segs(hatchSegs(z.hard, 3, 45), dim ? DIM : plain ? 0x6a6a6a : 0x4b4b4b, 0.48, 7.7, dim ? DIM_O : 1);
    if (selL) withPN(projNorm(doc), () => this.drawLimitFocus(selL, fr));
    for (const l of ls) {
      const sel = l.id === this.selLimit, on = isActive(l), col = sel ? ACC : dim ? DIM : on ? 0x2f2f2f : 0x8a8780;
      // 4-bosqich: ELU tayanchlari (OSM power=tower/pole) — tik chiziq va tepada nuqta, simlar tayanchlar tepasi boʻylab.
      // Balandlik kuchlanishga qarab — TAXMIN (normada yoʻq): ≤ 1 kV 9 m, ≤ 20 kV 11 m, 35 kV 18 m, 110 kV 26 m, 220 kV 32 m, undan yuqori 40 m
      if (l.kind === 'elu' && l.poles?.length && l.elu !== 'kabel' && l.elu !== 'demontaj') {
        const kv = l.kv ?? 10, hp = kv <= 1 ? 9 : kv <= 20 ? 11 : kv <= 35 ? 18 : kv <= 110 ? 26 : kv <= 220 ? 32 : 40, pc = sel ? C.preview : 0x4a3f6b;
        const P = l.poles.map(fr.toLocal), v: number[] = [], tops: THREE.Vector3[] = [];
        for (const q of P) { const g = this.H(q[0], q[1]); v.push(q[0], g, -q[1], q[0], g + hp, -q[1]); tops.push(new THREE.Vector3(q[0], g + hp, -q[1])); }
        const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
        const pl = new THREE.LineSegments(pg, new THREE.LineBasicMaterial({ color: pc })); pl.renderOrder = 8.3; pl.userData.limit = true; pl.userData.poles = l.id; this.world.add(pl);
        const pt = new THREE.Points(new THREE.BufferGeometry().setFromPoints(tops), new THREE.PointsMaterial({ color: pc, size: 6, sizeAttenuation: false })); pt.renderOrder = 8.4; pt.userData.limit = true; this.world.add(pt);
        // simlar: oʻq boʻylab, har oʻq nuqtasiga eng yaqin tayanch tepasi
        const ax = l.axis?.map(fr.toLocal) ?? [], wire = ax.map(a => { let b = tops[0], bd = Infinity; for (let i = 0; i < P.length; i++) { const d = Math.hypot(P[i][0] - a[0], P[i][1] - a[1]); if (d < bd) { bd = d; b = tops[i]; } } return bd < 20 ? b : new THREE.Vector3(a[0], this.H(a[0], a[1]) + hp, -a[1]); });
        if (wire.length >= 2) { const wl = new THREE.Line(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: pc })); wl.renderOrder = 8.3; wl.userData.limit = true; wl.userData.sim = l.id; this.world.add(wl); }
      }
      if (l.kind === 'suv' && !l.rings?.length && l.axis) { const p = l.axis.map(fr.toLocal), ln = line(densify(p, 6, false), sel ? C.preview : on ? 0x2f7fb5 : 0x8a8780, 0.6, false, 8.2, this.H); ln.userData.limit = true; this.world.add(ln); continue; }
      if (l.kind === 'elu') { if (!l.axis) continue; const p = l.axis.map(fr.toLocal); if (on) { const ln = line(densify(p, 6, false), sel ? C.preview : 0x7a4fb0, 0.6, false, 8.2, this.H); ln.userData.limit = true; this.world.add(ln); } else dashed(p, col, 0.6, 8.2, false); continue; }
      for (const r of l.rings ?? []) { const p = r.map(fr.toLocal); if (on) { const ln = line(densify(p, 6, true), col, 0.55, true, 8.1, this.H); ln.userData.limit = true; this.world.add(ln); } else dashed(p, col, 0.55, 8.1); }
    }
  }

  /**
   * 09.12 (egasi: «tanlangan obyekt xaritada koʻrinmaydi — sahna qorongʻulashib, faqat ushlagan narsa koʻrinsin»):
   * butun sahna ustida qora parda (62 %), teshigi — obyektning toʻliq bufer zonasi (uchastka bilan kesilmagan); teshik cheti koʻk tasma,
   * obyekt koʻk toʻldirilgan, kichik obyekt (< 40 m) atrofida oq nishon doirasi, tepasida «C-n · SMZ m» yorligʻi (ekranda doimiy oʻlcham).
   * Faol boʻlmagan (buziladi, koʻchiriladi) yoki buferi yoʻq cheklov — obyekt atrofidagi doira teshik.
   */
  private drawLimitFocus(l: Limit, fr: ReturnType<typeof frame>): void {
    const ACC = LIM_ACC, pts = l.rings?.[0]?.map(fr.toLocal) ?? l.axis?.map(fr.toLocal); if (!pts || pts.length < 2) return;
    const closed = !!l.rings?.[0] && pts.length >= 3, aHa = closed ? Math.abs(pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2e4 : 0;
    const zm = !isActive(l) || l.kind === 'suv' || l.kind === 'elu' || !closed ? 0 : szzOf(l, aHa).m;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, dia = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    const add = (o: THREE.Object3D) => { o.userData.layer = 2; o.userData.limit = true; o.userData.limFocus = true; this.world.add(o); };
    const circ = (x: number, y: number, r: number): XY[] => Array.from({ length: 64 }, (_, i) => [x + Math.cos(i / 64 * Math.PI * 2) * r, y + Math.sin(i / 64 * Math.PI * 2) * r] as XY);
    const mat = (color: number, op: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
    // qalin tasma (metrda): har kesma — toʻrtburchak, burchaklar — doira
    const band = (r: XY[], w: number, order: number, cl = true) => {
      const P = cl ? [...r, r[0]] : r, v: number[] = [], h = (x: number, y: number) => this.H(x, y) + 0.9;
      for (let i = 0; i + 1 < P.length; i++) {
        const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1e-6) continue;
        const nx = -dy / L * w / 2, ny = dx / L * w / 2, A1 = [a[0] + nx, a[1] + ny], A2 = [a[0] - nx, a[1] - ny], B1 = [b[0] + nx, b[1] + ny], B2 = [b[0] - nx, b[1] - ny];
        for (const q of [A1, A2, B2, A1, B2, B1]) v.push(q[0], h(q[0], q[1]), -q[1]);
      }
      for (const a of P) for (let k = 0; k < 8; k++) { const t0 = k / 8 * Math.PI * 2, t1 = (k + 1) / 8 * Math.PI * 2, z = h(a[0], a[1]); v.push(a[0], z, -a[1], a[0] + Math.cos(t0) * w / 2, z, -(a[1] + Math.sin(t0) * w / 2), a[0] + Math.cos(t1) * w / 2, z, -(a[1] + Math.sin(t1) * w / 2)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      const m = new THREE.Mesh(g, mat(ACC, 1)); m.renderOrder = order; add(m);
    };
    const fillRing = (r: XY[], color: number, op: number, order: number) => {
      const m = new THREE.Mesh(drape(new THREE.ShapeGeometry(new THREE.Shape(r.map(p => new THREE.Vector2(p[0], p[1])))), this.H, 0.85, this.ctx ? 8 : 1e9), mat(color, op)); m.renderOrder = order; add(m);
    };
    // parda: katta kvadrat, teshigi — bufer (yoki obyekt atrofidagi doira)
    const R = zm > 0 ? zm : Math.max(30, dia / 2 + 20);
    const hole = zm > 0 ? bufferLocal(pts, zm, true) : [[circ(cx, cy, R)]];
    const E = 30000, sh = new THREE.Shape([new THREE.Vector2(cx - E, cy - E), new THREE.Vector2(cx + E, cy - E), new THREE.Vector2(cx + E, cy + E), new THREE.Vector2(cx - E, cy + E)]);
    for (const poly of hole) sh.holes.push(new THREE.Path(poly[0].map(p => new THREE.Vector2(p[0], p[1]))));
    const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, this.H(cx, cy) + 0.8, 0);
    const veil = new THREE.Mesh(g, mat(0x14171c, 0.62)); veil.renderOrder = 20; veil.userData.limVeil = true; add(veil);
    for (const poly of hole) poly.forEach(r => band(r, Math.max(1.6, R * 0.01), 21));
    // obyekt: koʻk toʻldirish; juda kichigi — oq nishon doirasi ichida
    if (closed) {
      if (dia < 40) { const cr = circ(cx, cy, dia / 2 + 14); fillRing(cr, 0xffffff, 0.85, 21.1); band(cr, 2.2, 21.2); }
      fillRing(pts, ACC, 0.6, 21.3);
    } else band(pts, 2.5, 21.3, false);
    // yorliq: «C-n · SMZ 300 m»
    const name = `C-${(this.lastDoc?.limits ?? []).indexOf(l) + 1}`, text = zm > 0 ? `${name} · ${tr('SMZ')} ${zm} m` : name;
    const c = document.createElement('canvas'), dpr = 2, fs = 13 * dpr, font = `600 ${fs}px "IBM Plex Sans", system-ui, sans-serif`;
    const x0 = c.getContext('2d')!; x0.font = font; const pad = 8 * dpr; c.width = Math.ceil(x0.measureText(text).width + pad * 2); c.height = Math.ceil(fs * 1.9);
    const x = c.getContext('2d')!; x.font = font; x.fillStyle = '#' + ACC.toString(16).padStart(6, '0'); x.beginPath(); x.roundRect(0, 0, c.width, c.height, c.height / 2); x.fill();
    x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(text, pad, c.height / 2 + dpr);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })), ly = closed ? Math.max(...ys) + (dia < 40 ? dia / 2 + 16 : 4) : Math.max(...ys) + 4;
    sp.center.set(0.5, 0); sp.position.set(cx, this.H(cx, ly) + 1, -ly); sp.renderOrder = 30;
    const fit = (cam: THREE.Camera) => { const hp = this.host.clientHeight || 1, wpp = cam === this.ortho ? 2 * ((this.ortho.userData.s as number) || 200) / this.ortho.zoom / hp : 2 * cam.position.distanceTo(sp.position) * Math.tan(this.persp.fov * Math.PI / 360) / hp; sp.scale.set(c.width / dpr * wpp, c.height / dpr * wpp, 1); };
    fit(this.cam); sp.onBeforeRender = (_r, _s, cam) => fit(cam); add(sp);
  }

  /** 02.11: dok darvozalar (logistika) — fasadda toʻq toʻrtburchaklar (3 × 3 m, qadam 4 m, chetlardan 6 m — ANDOZA) */
  private drawDocks(doc: Project, fr: ReturnType<typeof frame>): void {
    const v: number[] = [];
    for (const b of doc.buildings) {
      if (!b.docks?.length) continue;
      const r = b.footprint.map(fr.toLocal), g = Math.min(...r.map(p => this.H(p[0], p[1]))), L = bLevels(doc.settings, b), z0 = g + L.z0, hd = Math.min(3, L.at(1) - L.z0 - 0.3);
      for (const d of b.docks) {
        const a = r[d.edge], c = r[(d.edge + 1) % r.length]; if (!a || !c) continue;
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]); if (len < 14) continue;
        const ux = (c[0] - a[0]) / len, uy = (c[1] - a[1]) / len, nx = uy * 0.12, ny = -ux * 0.12;   // tashqariga (CCW halqa — oʻng normal)
        const step = (len - 12) / Math.max(1, d.n);
        for (let i = 0; i < d.n; i++) {
          const t0 = 6 + step * i + (step - 3) / 2, t1 = t0 + 3, p0 = [a[0] + ux * t0 + nx, a[1] + uy * t0 + ny], p1 = [a[0] + ux * t1 + nx, a[1] + uy * t1 + ny];
          v.push(p0[0], z0, -p0[1], p1[0], z0, -p1[1], p1[0], z0 + hd, -p1[1], p0[0], z0, -p0[1], p1[0], z0 + hd, -p1[1], p0[0], z0 + hd, -p0[1]);
        }
      }
    }
    if (!v.length) return;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x3d4147, side: THREE.DoubleSide })); m.renderOrder = 11; m.userData.docks = true; m.userData.layer = 3; this.world.add(m);
  }

  /** c74: grafika shabloni — loyihaniki (doc.gstyle) yoki varaq aksonometriyasi uchun vaqtincha (setGStyleOverride) */
  private gsc: GStyle | null = null;
  private gsOv: string | null = null;
  /** funksiya rangi: shablon palitrasi yoki ZONE_COL */
  /** «Funksiya» uslubida binolar rangi (albom belgilari uchun) */
  useColor(u: string): number { return this.zc(u) ?? C.bld; }
  private zc(u: string): number | undefined { const c = this.gsc?.uses?.[u as keyof NonNullable<GStyle['uses']>]; return c ? parseInt(c.slice(1), 16) : ZONE_COL[u]; }
  /** shablon daraxtlari ranglari (null — asl dumaloq): «Chizma» uslubida — asl, «Gips maket»da — ochroq */
  /** 11.11 (egasi): sahnada — xira daraxt ranglari (sceneTreeCols), varaq/albom rasmida (drawingShot) — shablonning oʻz ranglari */
  private treeCols(): number[] | null {
    const L = this.lk;   // 07.12: uslubda shablon daraxtlari — shablon shakli, uslub rangi (atrofniki loyihanikidan bir ton och)
    if (L && this.gsc) { const t = mixHex(hexN(L.tree), hexN(L.bg), 0.35); return [mixHex(t, 0xffffff, 0.06), t, mixHex(t, 0x000000, 0.06)]; }
    const T = this.inShot ? this.gsc?.trees3d : sceneTreeCols(this.gsc); return T && this.style !== 'minimal' ? (this.style === 'arctic' ? T.map(c => tint(c, 0.55)) : T) : null; }
  /** 22.12: Nozik ranglari; grafika shabloni tanlansa — daraxt toji va konturi shablondan. Har shablonga bitta obyekt: qatlam kalitlarida ham shu turadi */
  private get finePal(): FinePal | null {
    const F = this.lk?.fine ?? null, G = this.gsc, T = G?.trees; if (!F || !G || !T) return F;
    let p = this.finePals.get(G); if (!p) this.finePals.set(G, p = { ...F, tree: T.fills[0], treeLine: T.stroke, treeOld: T.fills[1] ?? T.fills[0] }); return p;
  }
  private finePals = new Map<GStyle, FinePal>();
  private treeObjs(pts: XY[], H: HeightFn, color: number): THREE.Object3D[] { const F = this.finePal; if (F) return fineTrees(pts, H, F, color === 0xdfe6dc, !Scene3D.LOW);   // 22.12: Nozik — doira toj; mavjud daraxtlar (0xdfe6dc) toʻqroq
    const T = this.treeCols(); return T ? styledTreeMeshes(pts, H, T) : treeMeshes(pts, H, color); }
  /** 11.11: OSM kontekst daraxtlari ham shablon shakli va rangida (InstancedMesh, kam poligon); «Asl uslub»da — avvalgidek */
  private syncCtxTrees(): void {
    if (!this.ctx) return; const L = this.lk, F = L?.fine, was = this.ctx.treeStyle, cols = F ? null : this.treeCols(), k = F ? L.id : cols?.join(',') ?? '', ch = k !== this.ctxTreeKey; this.ctxTreeKey = k;
    this.ctx.setTreeStyle(cols, F ? { key: k, make: (c, t) => fineCtxTrees(c, t, F, L.bg, !Scene3D.LOW) } : null); if (was !== this.ctx.treeStyle && (this.iso || this.aptView)) this.applyIsoCtx();
    if (ch && this.lk) this.applyStyle();   // 07.12: yangi daraxt meshlari (tanalari) — uslub rangida
  }
  private ctxTreeKey = '';
  /** kontekst sputnik tasviri bilan qurilganmi (shablon foni sputnikda qoʻllanmaydi) */
  private ctxSat = false;
  /** 11.11: shablonning och vektor foni — kontekst qismlari ranglari (sputnikda, «Chizma» va «Gips maket» uslublarida — yoʻq) */
  /**
   * Hovlilar qatlami: trotuar, maysa, yoʻlaklar, maydonchalar, daraxtlar, kirishlar (09.12: update() dan ajratildi —
   * hovli workeri natijasi kelganda butun sahna emas, faqat shu qatlam qayta quriladi: refreshYards)
   */
  private buildYards(doc: Project, plan: ReturnType<typeof computePlan>, fr: ReturnType<typeof frame>, st: SceneStyle, yk: unknown[]): void {
    const toV2 = (p: XY) => new THREE.Vector2(p[0], p[1]);
    const yardN0 = this.world.children.length;
    const alb = this.album, plainS = st === 'arctic' || st === 'minimal';
    const col = { pave: plainS ? 0xf4f3f0 : alb ? 0xf1eee8 : 0xdcd6cb, green: plainS ? 0xeceee8 : alb ? 0xd5e4c4 : 0xa9cc8c, path: plainS ? 0xf7f6f4 : alb ? 0xf6f3ee : 0xe7e0d2,
      bolalar: plainS ? 0xf0ede8 : 0xf0c58a, kattalar: plainS ? 0xf0ede8 : 0xeadfc8, sport: plainS ? 0xe9ece6 : 0x8fbf98, xojalik: plainS ? 0xeeeeee : 0xcfcac1, tajriba: plainS ? 0xeceee8 : 0xc9b48f };
    // 02.11 (egasi: «sahna juda ogʻir»): hovli boʻlaklari (qoplama, maysa, yoʻlak, maydoncha) rang va sath boʻyicha bitta mesh —
    // avval har boʻlak alohida mesh edi (94 binoli loyihada ~1000 chizish chaqiruvi, koʻpi bitta uchburchak)
    const fillB = new Map<string, { c: number; order: number; gs: THREE.BufferGeometry[] }>();
    const bucket = (bk: string, c: number, order: number) => fillB.get(bk) ?? fillB.set(bk, { c, order, gs: [] }).get(bk)!;
    let rec: YardMemo['fills'] | null = null;   // joriy hovli memosi (yozish)
    const fill = (mp: XY[][][], c: number, lift: number, order: number, Hf: HeightFn = this.H) => mp.forEach(poly => {
      if (!poly[0] || poly[0].length < 3) return;
      const gg = fillGeo(poly, Hf, lift, this.ctx ? 8 : 1e9), bk = `${c}|${order}`;
      const g = gg.index ? gg.toNonIndexed() : gg; bucket(bk, c, order).gs.push(g); rec?.push({ bk, c, order, g });
    });
    const yards = bgOverlay(doc, this.yardsOf(doc), fr), trees: XY[] = [], siteRL = doc.site ? doc.site.rings[0].map(fr.toLocal) : null;
    const yj = yards.map(y => JSON.stringify(y));
    const M = this.yardMemo, memo = M && M.H === this.H && M.ctx === !!this.ctx && M.plan === plan && M.site === doc.site ? M.m : new Map<string, YardMemo>();
    const next = new Map<string, YardMemo>();
    this.yardMemo = { H: this.H, ctx: !!this.ctx, plan, site: doc.site, m: next };
    const exNear = existTrees(doc).near;   // 06.12: mavjud daraxtlar (reyestr / inventarizatsiya) — loyiha daraxtlari faqat boʻsh joyga
    // maydoncha jihozlari (playkit): rang boʻyicha bitta mesh va bitta LineSegments — sahna yengil
    const kitF: Record<string, THREE.Shape[]> = {}, kitL: Record<string, number[]> = {}, fenceV: number[] = [], fenceTop: number[] = [];
    const wallsR = this.lk?.fine && yards.some(y => y.fences?.length) ? doc.buildings.map(b => b.footprint.map(fr.toLocal)) : null;   // 22.12: Nozik — uy devoriga yopishgan toʻsiq chizilmaydi
    const gridL: number[] = [];   // 22.12: gazon panjarasi toʻri — barcha hovlilar uchun bitta LineSegments
    yards.forEach((y, yi) => {
      // 31.10: stilobat tomi landshafti — tom sathida (bino asosi + stilobat balandligi)
      const pb = y.roofOf ? doc.buildings.find(b => b.id === y.roofOf) : undefined;
      const zr = pb ? Math.min(...pb.footprint.map(fr.toLocal).map(p => this.H(p[0], p[1]))) + (y.z ?? 0) : 0;
      const Hy: HeightFn = pb ? () => zr : this.H;
      if (this.isoLocal && plan.blocks[y.block] && !this.inIso(plan.blocks[y.block].rings[0])) return;   // izolyatsiya: faqat hudud hovlilari
      // memo: shu hovli (JSON) va sath avval uchburchaklangan boʻlsa — tayyor geometriya va yongʻin yoʻli konturlari
      const mk = `${yj[yi]}|${zr}|${alb ? 1 : 0}|${plainS ? 1 : 0}`, hitM = memo.get(mk), cur = hitM ?? { fills: [], fire: [] }; next.set(mk, cur); rec = hitM ? null : cur.fills;
      if (hitM) for (const f of hitM.fills) bucket(f.bk, f.c, f.order).gs.push(f.g);
      else fill(y.paving, col.pave, 0.32, 1, Hy), fill(y.green, col.green, 0.33, 2, Hy), fill(y.paths, col.path, 0.34, 3, Hy);
      if (y.fire) {
        if (!hitM) {
          fill(y.fire.lane, plainS ? 0xe6e4df : alb ? 0xe4ddd0 : 0xcdc4b4, 0.345, 3.5, Hy); if (y.fire.turns?.length) fill(y.fire.turns, plainS ? 0xe6e4df : alb ? 0xe4ddd0 : 0xcdc4b4, 0.345, 3.5, Hy);
          // 22.12 (egasi, PR 1098 qoldigʻi): keng alleyaning yuk koʻtaradigan maysa qismi (gazon panjarasi) — qattiq qoplama emas, maysa rangida
          // 22.12 (egasi: «rasmda farq yoʻq» — och uslubda maysa va qoplama deyarli bir xil oq): ustiga gazon panjarasi belgisi — 2 m toʻr
          { const ag = alleyGrass(y); if (ag.length) { const mp = ag.map(p => p.map(r => r.slice(0, -1).map(q => [q[0], q[1]] as XY))); fill(mp, plainS ? 0xe4e8dc : alb ? 0xcbdcb6 : 0x9cbf80, 0.347, 3.6, Hy); cur.grid = hatchGrid(mp, 2, Hy, 0.4); } }
          const fe = [plan.blocks[y.block]?.rings[0] ?? [], ...(siteRL ? [siteRL] : [])];
          for (const poly of y.fire.lane) for (const r of poly) for (const pl of (y.z ? [[...r, r[0]]] : openOnEdge(r, fe, 0.4, (y.fire.mouths ?? []).map(m => ({ p: m.p, r: y.fire!.w / 2 + 3.5 }))))) cur.fire.push(pl);
        }
        for (const pl of cur.fire) { const l = line(densify(pl, 6), plainS ? 0xb9b6ae : 0xc0503a, 0.42, false, 6.55, Hy); l.userData.fireLane = true; this.world.add(l); }
        if (cur.grid) for (const v of cur.grid) gridL.push(v);
      }
      rec = null;
      for (const q of y.play) {
        fill([[q.ring]], col[q.kind], 0.35, 4, Hy); { const e = line(densify([...q.ring], 6, true), plainS ? 0xc9c6bf : 0x9a8f7c, 0.4, true, 6.5, Hy); e.userData.playEdge = true; this.world.add(e); }
        // 06.11 (c62): MTM guruh maydonchasi soyaboni — 2,6 m balandlikda yupqa tom va 4 ustun (ANDOZA)
        if (q.canopy) {
          const c0 = q.canopy.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4] as XY, [0, 0] as XY), z0 = Hy(c0[0], c0[1]);
          const g = new THREE.ExtrudeGeometry(new THREE.Shape(q.canopy.map(toV2)), { depth: 0.15, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
          const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: plainS ? 0xf2f1ee : 0xe9dcc4 })); m.position.y = z0 + 2.6; m.castShadow = true; m.userData.canopy = true; this.world.add(m);
          for (const p of q.canopy) { const pg = new THREE.BoxGeometry(0.14, 2.6, 0.14), pm = new THREE.Mesh(pg, new THREE.MeshLambertMaterial({ color: plainS ? 0xb9b6ae : 0x8a6f4e })); const ux = p[0] + (c0[0] - p[0]) * 0.04, uy = p[1] + (c0[1] - p[1]) * 0.04; pm.position.set(ux, z0 + 1.3, -uy); pm.userData.canopy = true; this.world.add(pm); }
        }
        for (const k of q.kit ?? []) {
          if (k.f) (kitF[pb ? `${k.c}@${zr}` : k.c] ??= []).push(new THREE.Shape(k.f.map(toV2)));
          if (k.l) { const a = (kitL[k.c] ??= []); for (let i = 1; i < k.l.length; i++) { const p0 = k.l[i - 1], p1 = k.l[i]; a.push(p0[0], Hy(p0[0], p0[1]) + 0.43, -p0[1], p1[0], Hy(p1[0], p1[1]) + 0.43, -p1[1]); } }
        }
      }
      // sport hududi (31.10): maydon rangi, oq belgilar, yopiq majmua — past quti
      for (const q of y.sport ?? []) {
        const SC: Record<string, number> = plainS ? { stadion: 0xe6ebe2, yolka: 0xeee6e2, futbol: 0xe6ebe2, minifutbol: 0xe6ebe2, tennis: 0xe2e8ee, basket: 0xeee8e0, voley: 0xeee8e0, workout: 0xe8e8e8, basseyn: 0xe0ecf2, yopiq: 0xf2f2f2 }
          : { stadion: 0x5ea85a, yolka: 0xc4644c, futbol: 0x5ea85a, minifutbol: 0x6bb06a, tennis: 0x4f86b8, basket: 0xcf8a4e, voley: 0xd8b56a, workout: 0x9a9890, basseyn: 0x58b6de, yopiq: 0xdfe3e8 };
        if (q.k === 'basseyn' && q.lines[0]) fill([[q.lines[0].slice(0, -1)]], plainS ? 0xf4f3f0 : 0xe8e2d6, 0.355, 4.5, Hy);
        fill([[q.ring]], SC[q.k] ?? 0x8fbf98, q.k === 'stadion' ? 0.37 : 0.36, q.k === 'stadion' ? 5.5 : 5);
        for (const ln of q.k === 'basseyn' ? [] : q.lines) this.world.add(line(densify([...ln], 4, false), plainS ? 0xb9b6ae : 0xffffff, q.k === 'yolka' ? 0.42 : 0.4, false, 6.6, Hy));
        if (q.k === 'yopiq' && q.h) {
          const sh = new THREE.Shape(q.ring.map(toV2)), g = new THREE.ExtrudeGeometry(sh, { depth: q.h, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
          const c0 = q.ring.reduce((a, p) => [a[0] + p[0] / q.ring.length, a[1] + p[1] / q.ring.length] as XY, [0, 0] as XY);
          const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: plainS ? 0xf4f4f4 : 0xdfe6ee })); m.position.y = Hy(c0[0], c0[1]); m.castShadow = true; m.receiveShadow = true; m.userData.sport = true; this.world.add(m);
        }
      }
      // past uylar uchastkalari devori (31.10: «devorlari koʻrinmayapti») — 1,8 m (andoza), bitta birlashtirilgan mesh
      for (const r of y.fences ?? []) for (let i = 0; i < r.length; i++) for (const [a, b] of wallsR ? offWalls(r[i], r[(i + 1) % r.length], wallsR) : [[r[i], r[(i + 1) % r.length]]]) { const ha = Hy(a[0], a[1]), hb = Hy(b[0], b[1]); fenceV.push(a[0], ha, -a[1], b[0], hb, -b[1], b[0], hb + FENCE_H, -b[1], a[0], ha, -a[1], b[0], hb + FENCE_H, -b[1], a[0], ha + FENCE_H, -a[1]); fenceTop.push(a[0], ha + FENCE_H, -a[1], b[0], hb + FENCE_H, -b[1]); }
      for (const k of y.kit ?? []) if (k.f) (kitF[pb ? `${k.c}@${zr}` : k.c] ??= []).push(new THREE.Shape(k.f.map(toV2)));   // uchastka ichidagi ekin pushtalari
      // yongʻin rampasi: yerdan (t = 0) tom sathigacha (t = len) qiya tekislik; ikki yonida chiziq
      if (pb && y.ramp) {
        const R = y.ramp.ring, lo = y.ramp.lo, hi = y.ramp.hi, dx = hi[0] - lo[0], dy = hi[1] - lo[1], L2 = dx * dx + dy * dy || 1, g0 = this.H(lo[0], lo[1]);
        const zs = R.map(p => { const f = Math.max(0, Math.min(1, ((p[0] - lo[0]) * dx + (p[1] - lo[1]) * dy) / L2)); return g0 + (zr - g0) * f + 0.05; });
        if (y.ramp.inside) fill([[R]], plainS ? 0x9a978f : 0x5c5953, 0.36, 5, Hy);   // stilobat tomidagi ochiq tuynuk (rampa ichida)
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(R.flatMap((p, k) => [p[0], zs[k], -p[1]]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: plainS ? 0xe6e4df : 0xcdc4b4, side: THREE.DoubleSide })); m.receiveShadow = true; m.userData.ramp = true; this.world.add(m);
        const v: number[] = []; for (const [i0, i1] of (zs[1] - zs[0] > zs[3] - zs[0] ? [[0, 1], [3, 2]] : [[0, 3], [1, 2]])) v.push(R[i0][0], zs[i0] + 0.9, -R[i0][1], R[i1][0], zs[i1] + 0.9, -R[i1][1]);   // toʻsiq (0,9 m)
        const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); this.world.add(new THREE.LineSegments(gl, new THREE.LineBasicMaterial({ color: plainS ? 0xb9b6ae : 0xc0503a })));
      }
      if (pb) { if (y.trees.length) this.world.add(...this.treeObjs(y.trees, Hy, st === 'arctic' ? 0xeef1ea : st === 'minimal' ? 0xd2d2d2 : alb ? 0xa9c993 : 0x6f9f4c)); } else trees.push(...y.trees.filter(q => !exNear(q)));
    });
    if (fenceV.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(fenceV, 3)); g.computeVertexNormals();
      const fm = { color: plainS ? 0xeeece8 : alb ? 0xe9e3d8 : 0xd8cbb4, side: THREE.DoubleSide };
      const m = new THREE.Mesh(g, this.lk?.fine ? new THREE.MeshBasicMaterial(fm) : new THREE.MeshLambertMaterial(fm)); m.castShadow = true; m.receiveShadow = true; m.userData.fence = true; this.world.add(m);   // Nozik: qoʻshni uchastkalar toʻsigʻi ustma-ust — bir xil rangda miltillamaydi
      if (this.lk?.fine) { const l = fineFence(fenceTop, this.lk.fine); if (l) this.world.add(l); }
      else { const gt = new THREE.BufferGeometry(); gt.setAttribute('position', new THREE.Float32BufferAttribute(fenceTop, 3));
        const lt = new THREE.LineSegments(gt, new THREE.LineBasicMaterial({ color: plainS ? 0xb9b6ae : 0x8a7f6c })); lt.userData.fence = true; this.world.add(lt); }
    }
    const KC: Record<string, number> = plainS ? { qum: 0xece9e2, jihoz: 0xc9c6bf, yogoch: 0xb9b6ae, oq: 0xffffff, chiziq: 0xa9a59c, gul: 0xe4e6df, ekin: 0xdfe3d8 }
      : { qum: 0xf3dea6, jihoz: 0xd9654b, yogoch: 0x9c7752, oq: 0xffffff, chiziq: 0x6b6458, gul: 0xd98fa8, ekin: 0x7fa95c };
    for (const [ck, sh] of Object.entries(kitF)) {
      const [c, zk] = ck.split('@'), zz = zk != null ? Number(zk) : NaN;
      const m = new THREE.Mesh(drape(new THREE.ShapeGeometry(sh), Number.isFinite(zz) ? () => zz : this.H, 0.38, this.ctx ? 8 : 1e9), new THREE.MeshBasicMaterial({ color: KC[c], transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -10 }));
      m.renderOrder = 6.3; m.userData.playKit = c; this.world.add(m);
    }
    if (gridL.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(gridL, 3));
      const ls = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: plainS ? 0xc3cbb8 : alb ? 0xa3bd8c : 0x7a9f5e, transparent: true, opacity: 1 })); ls.renderOrder = 6.56; ls.userData.alleyGrid = true; this.world.add(ls);
    }
    for (const [c, v] of Object.entries(kitL)) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      const ls = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: KC[c], transparent: true, opacity: 1 })); ls.renderOrder = 6.6; ls.userData.playKit = c; this.world.add(ls);
    }
    for (const { c, order, gs } of fillB.values()) {
      const keep = (g: THREE.BufferGeometry) => { for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); return g; };
      const mg = mergeGeometries(gs.map(keep), false); if (!mg) continue;   // 09.12: har doim nusxa — manba geometriyalar memoda qoladi (GPU ga yuklanmaydi)
      const m = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5 - order, polygonOffsetUnits: -5 - order }));
      m.renderOrder = 6.2 + order * 0.01; m.userData.yardOrder = order; if (order === 4) m.userData.yardKind = Object.entries(col).find(([k, v]) => v === c && !['pave', 'green', 'path'].includes(k))?.[0]; this.world.add(m);
    }
    if (trees.length) this.world.add(...this.treeObjs(trees, this.H, st === 'arctic' ? 0xeef1ea : st === 'minimal' ? 0xd2d2d2 : alb ? 0xa9c993 : 0x6f9f4c));
    // hovliga kirishlar: arka (toʻq sariq), binolar oraligʻi (koʻk) — strelka hovliga; podyezd — kichik toʻq kvadrat
    const shp: Record<'arka' | 'oraliq' | 'podyezd', THREE.Shape[]> = { arka: [], oraliq: [], podyezd: [] };
    this.podyezdlar = [];
    for (const y of yards) for (const e of y.entries ?? []) {
      if (this.isoLocal && plan.blocks[y.block] && !this.inIso(plan.blocks[y.block].rings[0])) continue;
      const [px, py] = e.p, [dx, dy] = e.d, nx = -dy, ny = dx;
      if (e.kind === 'podyezd') { this.podyezdlar.push(e.p); const k = 1.1; shp.podyezd.push(new THREE.Shape([[px + (dx + nx) * k, py + (dy + ny) * k], [px + (dx - nx) * k, py + (dy - ny) * k], [px + (-dx - nx) * k, py + (-dy - ny) * k], [px + (-dx + nx) * k, py + (-dy + ny) * k]].map(q => toV2(q as XY)))); continue; }
      const L = 5, W = 2.6; shp[e.kind].push(new THREE.Shape([[px + dx * L / 2, py + dy * L / 2], [px - dx * L / 2 + nx * W, py - dy * L / 2 + ny * W], [px - dx * L / 4, py - dy * L / 4], [px - dx * L / 2 - nx * W, py - dy * L / 2 - ny * W]].map(q => toV2(q as XY))));
    }
    const ecol = { arka: plainS ? 0x8d877d : 0xd2692f, oraliq: plainS ? 0x8d877d : 0x2a6fb0, podyezd: plainS ? 0x5c5a55 : 0x3b3a37 };
    for (const kk of ['arka', 'oraliq', 'podyezd'] as const) if (shp[kk].length) {
      const m = new THREE.Mesh(drape(new THREE.ShapeGeometry(shp[kk]), this.H, 0.45, this.ctx ? 8 : 1e9), new THREE.MeshBasicMaterial({ color: ecol[kk], transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }));
      m.renderOrder = 6.6; m.userData.entries = kk; this.world.add(m);
    }
    if (this.lk?.fine) addAll(this.world, fineGround(this.world.children.slice(yardN0), this.lk.fine));   // 22.12: Nozik — yoʻlak va maydonchalar siyoh konturi
    this.yardC = { k: yk, objs: this.world.children.slice(yardN0), yj };
  }
  /** hovlilar qatlami kaliti: kirish maʼlumoti oʻzgarmasa qatlam qayta qurilmaydi (update va refreshYards) */
  private yardKey(doc: Project): unknown[] {
    return doc.site && doc.settings.yards ? [this.yardsOf(doc), computePlan(doc), this.style, this.album, this.gsc, this.lk, this.isoLocal ? JSON.stringify(this.iso) : '', this.H, !!this.ctx, bgOverlaySig(doc)] : [];
  }
  /**
   * 09.12 (egasi: «sahna juda ogʻir» — tahrirdan keyin 1–1,5 s): hovli workeri natijasi kelganda avval butun sahna qayta qurilardi
   * (183 binoli loyihada ~400 ms + birinchi kadr ~250 ms). Endi faqat hovlilar qatlami almashtiriladi
   */
  private refreshYards(doc: Project): void {
    if (!doc.site || !doc.settings.yards || this.lastDoc !== doc || !this.bctx || this.bctx.doc !== doc) { this.update(doc); return; }
    const yk = this.yardKey(doc);
    if (this.yardC && this.yardC.k.length === yk.length && this.yardC.k.every((x, i) => x === yk[i])) return;
    if (doc.streets.length && this.fxSig !== JSON.stringify(this.fireCross(doc))) { this.update(doc); return; }   // yongʻin oʻtish joylari (koʻchalar qatlamida) oʻzgardi
    { const ys = bgOverlay(doc, this.yardsOf(doc), frame(doc.origin)), c = this.yardC; if (c && c.yj.length === ys.length && ys.every((y, i) => JSON.stringify(y) === c.yj[i])) { c.k = yk; return; } }   // worker natijasi avvalgi bilan bir xil — qayta qurish shart emas
    let at = -1;   // yangi hovli obyektlari eski oʻrniga (update dagi tartib saqlanadi — bir sathdagi shaffof yuzalar tartibi oʻzgarmasin)
    if (this.yardC) { const objs = this.yardC.objs; at = objs.length ? this.world.children.indexOf(objs[0]) : -1; this.detach(objs); const tmp = new THREE.Group(); addAll(tmp, objs); retireGroup(tmp); this.yardC = null; }
    const n0 = this.world.children.length;
    this.buildYards(doc, computePlan(doc), frame(doc.origin), this.style, yk);
    const objs = this.world.children.slice(n0);
    if (at >= 0 && at < n0) { this.world.children.length = n0; this.world.children.splice(at, 0, ...objs); }
    for (const o of objs) o.userData.layer ??= 2;
    this.restyle(objs);
    this.invalidate();
  }
  private gsPal(): ReturnType<typeof gsScenePal> { return this.gsc && !this.lk && !this.ctxSat && this.style !== 'minimal' && this.style !== 'arctic' ? gsScenePal(this.gsc) : null; }
  /** Varaq aksonometriyasi: shu varaq shabloni bilan suratga olish (null — loyihaniki) */
  setGStyleOverride(id: string | null): void { if (id === this.gsOv) return; this.gsOv = id; if (this.lastDoc) this.update(this.lastDoc); }
  get gstyle(): string { return this.gsc?.id ?? 'joriy'; }
  /**
   * 09.12: qatlam keshi (koʻchalar, parkovkalar) — kirish maʼlumoti oʻzgarmasa obyektlar sahnada qoladi (hovlilar keshi kabi).
   * secHit — retireGroup dan OLDIN: kalit mos kelsa obyektlar sahnadan ajratib qoʻyiladi; secBuild — joyida qaytariladi yoki quriladi
   */
  private secC = new Map<string, { k: unknown[]; objs: THREE.Object3D[] }>();
  /** update ichida keshdan qaytgan obyektlar — restyle faqat yangilariga (uslub/tanlov oʻzgarmagan boʻlsa) */
  private reused = new Set<THREE.Object3D>();
  private restyleKey: unknown[] = [];
  private secHit(name: string, k: unknown[]): boolean {
    const c = this.secC.get(name); if (c && Scene3D.sameKey(c.k, k)) { this.detach(c.objs); for (const o of c.objs) this.reused.add(o); return true; }
    this.secC.delete(name); return false;
  }
  private secBuild(name: string, k: unknown[], hit: boolean, build: () => void): void {
    if (hit) { addAll(this.world, this.secC.get(name)!.objs); return; }
    const n0 = this.world.children.length; build(); this.secC.set(name, { k, objs: this.world.children.slice(n0) });
  }
  /** 22.12: Nozik — hudud oq varagʻi va siyoh cheti; atrof yuklanmagan boʻlsa varaqning ingichka qalinligi ham koʻrinadi */
  private fineSite(rings: XY[][]): void {
    const F = this.lk!.fine!, rs = rings.filter(r => r.length >= 3); if (!rs.length) return;
    const outer = rs.filter((r, i) => !rs.some((q, j) => j !== i && Math.abs(area(q)) > Math.abs(area(r)) && pointInRing(r[0], q))), v2 = (r: XY[]) => r.map(p => new THREE.Vector2(p[0], p[1]));
    const sh = outer.map(r => { const s = new THREE.Shape(v2(r)); for (const q of rs) if (!outer.includes(q) && pointInRing(q[0], r)) s.holes.push(new THREE.Path(v2(q))); return s; });
    const top = drape(new THREE.ShapeGeometry(sh), this.H, 0.2, this.ctx ? 8 : 1e9);
    for (const o of finePlate(top, rs.map(r => densify(r, 10, true)), (x, y) => this.H(x, y), F, this.ctx ? 0 : PLATE)) { o.userData.layer = 2; this.world.add(o); }
  }
  private fxSig = '';
  private parkPrev: Project['buildings'] | null = null;
  private parkVer = 0;
  private fpPrev: unknown[] | null = null;
  private fpVer = 0;
  update(doc: Project): void {
    if (this.long && !this.longOn) { this.longDoc = doc; return; }   // albom surati olinmoqda (startLong) — tugagach yangilanadi
    this.lastDoc = doc;
    { const g = gstyleById(this.gsOv ?? doc.gstyle), was = this.gsc; this.gsc = g.id === 'joriy' ? null : g; if (was !== this.gsc) { this.syncBase(); this.applyStyle(); } this.syncCtxTrees(); }
    { const f0 = frame(doc.origin); this.isoLocal = this.iso ? this.iso.map(r => r.map(f0.toLocal)) : null; }
    this.detIds = this.pickLod(doc); this.lodKey = [...this.detIds].sort().join('|'); this.liteOn = this.liteWanted(); this.liteDirty = true;
    // 18.11 (T2b, egasi: «generatsiyada qotadi»): hovlilar qatlami (qoplama, maysa, maydonchalar, daraxtlar, kirishlar) — kirish
    // maʼlumoti (landscape memo, kvartallar, uslub, izolyatsiya, relyef) oʻzgarmasa qayta qurilmaydi va GPU ga qayta yuklanmaydi.
    // Eski obyektlar sahnadan darhol olinadi, xotiradan boʻshatish keyinroq (retireGroup) — bosish javobini kutdirmaydi
    const yk = this.yardKey(doc);
    const reuseY = !!this.yardC && yk.length > 0 && this.yardC.k.length === yk.length && this.yardC.k.every((x, i) => x === yk[i]);
    const fr = frame(doc.origin);
    const toV2 = (p: XY) => new THREE.Vector2(p[0], p[1]);
    const tag = (L: number) => { for (const o of this.world.children) o.userData.layer ??= L; };
    const st = this.style, plain = st === 'arctic' || st === 'minimal';
    // loyiha binolari / seksiyalari: noturar pastki qavatlar toʻq tasma, har seksiya alohida (chegaralari koʻrinadi)
    const fh = doc.settings.floorHeight, aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    // qoʻshni seksiyalar choklari (umumiy devor, bir xil balandlikdagi tom) — chizilmaydi
    const flat = (b: Project['buildings'][number]) => !(b.gen && (b.gen.kind === 'uy' || b.gen.kind === 'taunhaus'));
    const TP = doc.buildings.map(b => tierParts(b.footprint.map(fr.toLocal), b.floors, b.tiers));
    const P3 = doc.buildings.map((b, i) => { const r = b.footprint.map(fr.toLocal), L = bLevels(doc.settings, b), g = Math.min(...r.map(p => this.H(p[0], p[1]))); return { ring: r, base: g + L.z0, top: g + L.at(TP[i][0]?.f1 ?? b.floors) }; });
    const W = this.lk?.fine ? P3.map((p, i) => ({ ...p, top: this.fineTiers({ doc, TP, P3 }, i)[0]?.y1 ?? p.top })) : P3;   // 23.12: Nozik — devor tepasi: tom ichidagi qavatlar (mansarda) qoʻshnining tom chetini va chokini yopmaydi
    const SM = seams(W.filter((_, i) => flat(doc.buildings[i]))), smOf = new Map<string, number>(); let si = 0; doc.buildings.forEach(b => { if (flat(b)) smOf.set(b.id, si++); });
    const focus = this.selected && doc.buildings.some(b => b.id === this.selected);
    // tutash seksiyalar (bir xil qavat va qiya tom turi, pogʻonasiz) — bitta yaxlit tom (endova, uzluksiz tizma)
    const GR = groupRoofs(doc);
    // 07.12 (T2): tomdagi ustqurmalar — zina chiqishi, lift mashina xonasi (seksiya rejasidan), boshqa binolarda — yadro
    // 08.12: koʻpburchaklar hisob workeridan (setRoofBoxes) — seksiya rejasi asosiy oqimda hisoblanmaydi (etalonda ~8 s, fayl ochish qotardi).
    // Bino surilgan boʻlsa (izi boshqa) — eski ustqurma chizilmaydi, yangi hisob kelganda shu bino qayta quriladi
    const RB = new Map<string, RoofBox[]>(); for (const b of doc.buildings) { const e = this.rbLast.get(b.id); if (e && e.fp === b.footprint && e.fl === b.floors) RB.set(b.id, e.boxes); }
    const B: BCtx = { doc, fr, fh, aniso, TP, GR, RB, P3, SM, smOf, focus: !!focus, st, plain, toV2 };
    this.bctx = B;
    this.reused.clear();
    const bk = this.bKeys(doc, B);   // 09.12: kaliti oʻzgarmagan binolar sahnadan ajratib qoʻyiladi (retireGroup ularga tegmaydi)
    // 09.12: koʻchalar va parkovkalar qatlamlari — kalit oʻzgarmasa qayta qurilmaydi (183 binoli loyihada 40–50 + 25–35 ms edi)
    const isoS = this.isoLocal ? JSON.stringify(this.isoLocal) : '', yardsNow = doc.settings.yards ? this.yardsOf(doc) : null;
    { const pk = doc.buildings.filter(b => b.use === 'avtoturargoh'); if (!(this.parkPrev && pk.length === this.parkPrev.length && pk.every((x, i) => x === this.parkPrev![i]))) this.parkVer++; this.parkPrev = pk; }
    const kS: unknown[] = [doc.streets, doc.profiles, doc.rounds, this.ctxRoad, doc.origin, doc.site, doc.settings, doc.sections ?? null, doc.cuts ?? null, doc.keep, doc.treeInv ?? null, doc.treeInv?.length ? existTrees(doc) : null, this.ctx, this.H, st, this.album, this.paint, this.inShot, this.selStreet, this.hideGone, this.entryMarks, this.pvVisible(), isoS, yardsNow, this.ctx?.inSite.length ?? 0, this.ctx?.roads?.length ?? 0, this.finePal];
    // 10.12: razmetka binolar iziga bogʻliq (nogironlar joylari — oʻz binolariga eng yaqin; rejada garaj ustidagi bino konturi) — iz oʻzgarsa qatlam qayta quriladi
    { const fp = doc.buildings.map(b => b.footprint); if (!(this.fpPrev && fp.length === this.fpPrev.length && fp.every((x, i) => x === this.fpPrev![i]))) this.fpVer++; this.fpPrev = fp; }
    const kG: unknown[] = [doc.garages, doc.origin, doc.settings, this.H, !!this.ctx, st, this.entryMarks, this.pvVisible(), isoS, this.parkVer, this.fpVer, this.lk?.fine ?? null];
    const hS = this.secHit('streets', kS), hG = this.secHit('garages', kG);
    if (reuseY) { this.detach(this.yardC!.objs); for (const o of this.yardC!.objs) this.reused.add(o); }
    else this.yardC = null;
    retireGroup(this.world);
    // Rangli dahalar ham, yoʻl tagligi ham ayni tutashuv geometriyasidan olinadi.
    const sk = this.streetGeoKey, curbR = doc.settings.recon ? CURB_R_RECON : CURB_R;
    let sg = sk && sk.rounds === doc.rounds && sk.site === doc.site && sk.streets === doc.streets && sk.profiles === doc.profiles && sk.origin === doc.origin &&
      sk.ctx === this.ctx && sk.roadKey === this.ctxRoad && sk.H === this.H && sk.curbR === curbR ? sk.sg : null;
    if (!sg && (doc.streets.length || doc.rounds?.length || (doc.site && this.ctx?.roads.length))) {
      sg = projectStreetsGeo(doc.streets.map(s => ({ id: s.id, axis: s.axis.map(fr.toLocal), parts: profileById(s.profile).parts })), this.H, this.ctx?.roads ?? [], { curbR, rounds: endShapes(doc), site: doc.site?.rings.map(r => r.map(fr.toLocal)) });
      this.streetGeoKey = { rounds: doc.rounds, site: doc.site, roadKey: this.ctxRoad, streets: doc.streets, profiles: doc.profiles, origin: doc.origin, ctx: this.ctx, H: this.H, curbR, sg };
    }
    this.blockFaces = [];
    if (doc.site) {
      const rings = doc.site.rings.map(r => r.map(fr.toLocal));
      // kvartallar (uchastka − koʻcha koridorlari), funksiya rangida
      const plan = computePlan(doc);
      this.blockFaces = drawingFaces(plan, doc.streetGeometry === 2 && !this.ctx?.roads.length ? undefined : sg?.footprint);
      this.blockFaces.forEach(b => {
        const i = b.index;
        const sh = new THREE.Shape(b.rings[0].map(toV2)); b.rings.slice(1).forEach(h => sh.holes.push(new THREE.Path(h.map(toV2))));
        const g = drape(new THREE.ShapeGeometry(sh), this.H, 0.3, this.ctx ? 8 : 1e9);
        const sel = i === this.selBlock, out = !this.inIso(b.rings[0]);
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: st === 'minimal' ? 0xeeeeee : st === 'arctic' ? tint(this.zc(b.use) ?? C.site, 0.55) : this.zc(b.use) ?? C.site, transparent: true, opacity: (sel ? 0.9 : plain ? 0.55 : this.ctx ? 0.62 : 0.75) * (out ? 0.3 : 1), depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
        m.renderOrder = 6; m.userData.block = i; m.userData.use = b.use; m.userData.layer = 2; this.world.add(m);
        if (sel) b.rings.forEach(r => { const l = line(densify(r, 10, true), C.preview, 0.45, true, 8, this.H); l.userData.selLine = true; this.world.add(l); });
        else if (b.parcelId) b.rings.forEach(r => { const l = line(densify(r, 10, true), plain ? 0xb9b5ad : 0x9a8a68, 0.22, true, 7.5, this.H); l.userData.layer = 2; l.userData.parcelLine = true; this.world.add(l); });   // parsel chegarasi (bir xil rangli qoʻshnilardan ajratish)
      });
      if (this.lk?.fine) this.fineSite(rings);
      else rings.forEach(r => { const l = line(densify(r, 10, true), C.siteLine, 0.4, true, 7, this.H); l.userData.layer = 2; l.userData.siteLine = true; this.world.add(l); });
      // 09.12 (egasi): «Qatlamlar» oynasida yashirilgan cheklov turlari chizilmaydi (tanlangani — doim); hisobga taʼsir qilmaydi
      this.drawLimits(this.limHide.size && doc.limits ? { ...doc, limits: doc.limits.filter(l => l.id === this.selLimit || !this.limHide.has(l.kind)) } : doc, fr);
      if (this.lk?.fine) for (const o of this.world.children) if (o.userData.limit && !o.userData.limFocus) fineLimit(o, this.fogU);   // 22.12: Nozik — cheklov chiziqlari och va uzoqda tumanga singadi
      // 02.11: ishlab chiqarish zonalari SMZ (core/prodcheck: tur boʻyicha bufer) — uzuq kontur, ichiga shtrix tushmaydi (zona oʻzi rangli)
      for (const r of prodChecks(doc).zoneRings) {
        const l = line(densify(r, 6, true), plain ? 0x8a8780 : 0x9c6b2e, 0.5, true, 7.8, this.H); (l.material as THREE.Material).dispose();
        l.material = new THREE.LineDashedMaterial({ color: plain ? 0x8a8780 : 0x9c6b2e, dashSize: 4, gapSize: 2.5 }); l.computeLineDistances(); l.userData.layer = 2; l.userData.prodSzz = true; this.world.add(l);
      }
      // daha va yer uchastkasi yozuvlari (4.1): yerga yotadi, boʻsh joyda, masshtabga qarab qisqaradi; tanlanganida — oq kartochka
      this.buildLabels(doc, plan, fr);
      // hovlilar: trotuar, maysa, yoʻlaklar, maydonchalar, daraxtlar
      if (doc.settings.yards && reuseY) addAll(this.world, this.yardC!.objs);
      else if (doc.settings.yards) this.buildYards(doc, plan, fr, st, yk);
    }
    tag(2);
    this.secBuild('streets', kS, hS, () => {
    const streetN0 = this.world.children.length;
    // loyiha koʻchalari: profil boʻlaklari, chiziqlar, daraxtlar, qizil chiziqlar
    if (sg) {
      // 06.11 (egasi): geometriya kesilmaydi — uchastka ichidagi qismi tiniq, tashqarisi xira (sheyder niqobi); qizil chiziq va daraxtlar faqat ichida
      const siteR = doc.site ? doc.site.rings.map(r => r.map(fr.toLocal)) : null, mask = siteMask(siteR);
      // 23:10 (egasi): tashqi qism — atrofdagi mavjud koʻchalar uslubida (kontekst yoʻli rangi, joriy uslubda)
      const ctxCol = (name: string, def: number, ord?: number): THREE.Color => { let c: THREE.Color | null = null;
        this.ctx?.group.traverse(o => { const mm = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined; if (!c && o.name === name && mm?.color && (ord == null || mm.userData?.order === ord)) c = mm.color.clone(); });
        return c ?? new THREE.Color(def); };
      const FP = this.lk?.fine;   // 22.12: Nozik — atrof yuklanmagan boʻlsa koʻchaning tashqi uchi ham qogʻoz rangida
      const OUT = mask ? { asph: ctxCol('yoʻllar', FP ? hexN(FP.road) : CC.asphalt, 3.1), walk: ctxCol('trotuarlar', FP ? hexN(FP.walk) : CC.sidewalk), mark: ctxCol('chiziqlar', FP ? hexN(FP.mark) : CC.mark) } : null;
      const outKind = (k: string): 'asph' | 'walk' | 'mark' => k === 'chiziq' ? 'mark' : ASPH_K.test(k) ? 'asph' : 'walk';
      const fz = <T extends THREE.Mesh>(m: T, k: string): T => { m.userData.part = k; if (mask && OUT) { outsideAs(m.material as THREE.Material, mask, OUT[outKind(k)]); m.userData.siteOut = outKind(k); m.userData.sfC = OUT[outKind(k)]; } return m; };   // c77: part, sfC — varaq aksonometriyasi muharriri (yoʻl rangi)
      // Relyefdagi taglik ham trotuar singari mavjud yoʻl chegarasida tugaydi.
      { const pal = (st === 'arctic' ? PART_ARC : st === 'minimal' ? PART_MIN : this.album ? PART_ALB : PART_COL);
        for (const poly of sg.base) { if (!poly[0] || poly[0].length < 3) continue;
          const sh = new THREE.Shape(poly[0].map(toV2)); poly.slice(1).forEach(hh => sh.holes.push(new THREE.Path(hh.map(toV2))));
          const m = new THREE.Mesh(drape(new THREE.ShapeGeometry(sh), this.H, 0.06, this.ctx ? 8 : 1e9), new THREE.MeshBasicMaterial({ color: pal.trotuar, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
          m.renderOrder = 8.9; m.userData.corrBase = true; this.world.add(fz(m, 'trotuar')); } }
      const ord: [string, number][] = [['trotuar', 9], ['yashil', 9.1], ['parkovka', 9.1], ['qatnov', 9.2], ['avtobus', 9.21], ['tramvay', 9.21], ['velo', 9.22], ['chiziq', 9.3]];
      for (const [k, o] of ord) {
        const arr = sg.layers[k]; if (!arr?.length) continue;
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: (st === 'arctic' ? PART_ARC : st === 'minimal' ? PART_MIN : this.album ? PART_ALB : PART_COL)[k], depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 - o * 0.1, polygonOffsetUnits: -3 - o * 0.1 })); m.renderOrder = o; m.frustumCulled = false; m.userData.kochaQatlam = k; this.world.add(fz(m, k));
      }
      // Berk koʻcha burilish joylari alohida. Halqa kirishlari esa sg ichida hisoblangan.
      { const pal = (st === 'arctic' ? PART_ARC : st === 'minimal' ? PART_MIN : this.album ? PART_ALB : PART_COL);
        endShapes(doc).filter(e => e.kind !== 'halqa').forEach(e => ([['trotuar', e.outer, 9.25], ['qatnov', e.carriage, 9.35], ...(e.island ? [[e.paint ? 'trotuar' : 'yashil', e.island, 9.45]] : [])] as [string, XY[], number][]).forEach(([k, r, o]) => {
          const m = new THREE.Mesh(drape(new THREE.ShapeGeometry(new THREE.Shape(r.map(p => new THREE.Vector2(p[0], p[1])))), this.H, 0.16 + (o - 9.2) * 0.1, this.ctx ? 8 : 1e9), new THREE.MeshBasicMaterial({ color: pal[k], depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 - o * 0.1, polygonOffsetUnits: -3 - o * 0.1 }));
          m.renderOrder = o; this.world.add(fz(m, k));
        })); }
      // 07.11 (c69, egasi: «yongʻin yoʻllari koʻchalarga ulanmayapti»): hovli yongʻin yoʻlagidan qatnov qismigacha oʻtish (trotuar va
      // yashil tasma ustida, pasaytirilgan bordyur bilan) — core/firelink.ts; uchastka chegarasidagi ogʻizlar — atrofdagi (OSM) yoʻllargacha
      const fx = this.fireCross(doc);
      if (fx.polys.length) {
        const fcol = st === 'arctic' || st === 'minimal' ? 0xe6e4df : this.album ? 0xe4ddd0 : 0xcdc4b4;
        for (const r of fx.polys) { const m = new THREE.Mesh(drape(new THREE.ShapeGeometry(new THREE.Shape(r.map(toV2))), this.H, 0.13, this.ctx ? 8 : 1e9), new THREE.MeshBasicMaterial({ color: fcol, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4.2, polygonOffsetUnits: -4.2 }));
          m.renderOrder = 9.15; m.userData.fireCross = true; this.world.add(m); }
        for (const c of fx.curbs) { const l = line([c[0], c[1]], st === 'arctic' || st === 'minimal' ? 0x9a978f : 0x6d6a63, 0.2, false, 9.4, this.H); l.userData.fireCurb = true; this.world.add(l); }
      }
      // koʻchaga yetmagan ogʻiz — qizil «×» (meʼyorlar roʻyxatida fire-666 «koʻrib chiqish»)
      for (const p of fx.open) for (const [a, b] of [[[-2, -2], [2, 2]], [[-2, 2], [2, -2]]] as [XY, XY][]) { const l = line([[p[0] + a[0], p[1] + a[1]], [p[0] + b[0], p[1] + b[1]]], 0xd64532, 0.6, false, 9.6, this.H); l.userData.fireOpen = true; this.world.add(l); }
      (siteR ? sg.red.flatMap(r => clipLineToRings(r, siteR)) : sg.red).forEach(r => { const l = line(densify(r, 6), C.siteLine, 0.5, false, 9.5, this.H); (l.material as THREE.LineBasicMaterial).dispose(); l.material = new THREE.LineDashedMaterial({ color: C.siteLine, dashSize: 3, gapSize: 2 }); l.computeLineDistances(); l.userData.redLine = true; this.world.add(l); });
      doc.streets.forEach(st => { if (st.id !== this.selStreet) return; const l = line(densify(st.axis.map(fr.toLocal), 6), C.preview, 0.6, false, 9.6, this.H); l.userData.selLine = true; this.world.add(l); });
      // 12.11: koʻcha kesimlari A–A — chiziq (shtrix-punktir), uchlarida qalin tirnoq va harf (core/streetcut)
      // 13.11: «Kesim va fasad» chiziqlari (core/siluet) — shtrix chiziq, uchlarida koʻrish tomoniga tirnoq va raqam
      // 18.11 (egasi): varaq/albom/render rasmida (drawingShot) kesim belgilari (1–1, A–A) koʻrinmaydi — faqat ish sahnasida
      for (const c of this.inShot ? [] : doc.sections ?? []) {
        const fr = frame(doc.origin), a = fr.toLocal(c.a) as XY, b = fr.toLocal(c.b) as XY, Lc = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Lc < 5) continue;
        const ux = (b[0] - a[0]) / Lc, uy = (b[1] - a[1]) / Lc, nx = -uy * c.look, ny = ux * c.look, w = 0.35, quads: XY[][] = [];
        const quad = (p0: XY, p1: XY, hw: number) => { const qx = -(p1[1] - p0[1]), qy = p1[0] - p0[0], l = Math.hypot(qx, qy) || 1; quads.push([[p0[0] + qx / l * hw, p0[1] + qy / l * hw], [p1[0] + qx / l * hw, p1[1] + qy / l * hw], [p1[0] - qx / l * hw, p1[1] - qy / l * hw], [p0[0] - qx / l * hw, p0[1] - qy / l * hw]]); };
        for (let s0 = 0; s0 < Lc; s0 += 6) { const s1 = Math.min(Lc, s0 + 4); quad([a[0] + ux * s0, a[1] + uy * s0], [a[0] + ux * s1, a[1] + uy * s1], w); }
        for (const p of [a, b]) quad(p, [p[0] + nx * 6, p[1] + ny * 6], w * 1.6);
        const arr: number[] = [];
        for (const q of quads) for (const i of [0, 1, 2, 0, 2, 3]) { const v = q[i]; arr.push(v[0], this.H(v[0], v[1]) + 0.9, -v[1]); }
        const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
        const cm = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0x8f2f22, depthTest: false, transparent: true, side: THREE.DoubleSide })); cm.renderOrder = 46; cm.userData.sec = c.id; this.world.add(cm);
        for (const p of [a, b]) { const sp = labelSprite(c.label, true), q: XY = [p[0] + nx * 9, p[1] + ny * 9]; sp.position.set(q[0], this.H(q[0], q[1]) + 1, -q[1]); sp.center.set(0.5, 0.5); (sp.material as THREE.SpriteMaterial).depthTest = false; sp.renderOrder = 47; sp.userData.secLbl = c.label; this.world.add(sp); }
      }
      for (const c of this.inShot ? [] : doc.cuts ?? []) {
        const g = cutGeom(doc, c); if (!g) continue;
        // chiziq — 0,5 m enli shtrixlar (WebGL chizigʻi 1 px — xaritada koʻrinmaydi), uchlarida koʻrish yoʻnalishi tirnogʻi
        const quads: XY[][] = [], u: XY = [g.b[0] - g.a[0], g.b[1] - g.a[1]], Lc = Math.hypot(u[0], u[1]), ux = u[0] / Lc, uy = u[1] / Lc, w = 0.3;
        const quad = (p0: XY, p1: XY, hw: number) => { const nx = -(p1[1] - p0[1]), ny = p1[0] - p0[0], l = Math.hypot(nx, ny) || 1; quads.push([[p0[0] + nx / l * hw, p0[1] + ny / l * hw], [p1[0] + nx / l * hw, p1[1] + ny / l * hw], [p1[0] - nx / l * hw, p1[1] - ny / l * hw], [p0[0] - nx / l * hw, p0[1] - ny / l * hw]]); };
        for (let s0 = 0; s0 < Lc; s0 += 4) { const s1 = Math.min(Lc, s0 + (s0 === 0 || s0 + 4 >= Lc ? 3 : 2.4)); quad([g.a[0] + ux * s0, g.a[1] + uy * s0], [g.a[0] + ux * s1, g.a[1] + uy * s1], w); }
        for (const p of [g.a, g.b]) quad([p[0] + g.dir[0] * 0.3, p[1] + g.dir[1] * 0.3], [p[0] - g.dir[0] * 3.5, p[1] - g.dir[1] * 3.5], w);
        const arr: number[] = [];
        for (const q of quads) for (const i of [0, 1, 2, 0, 2, 3]) { const v = q[i]; arr.push(v[0], this.H(v[0], v[1]) + 0.8, -v[1]); }
        const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
        const cm = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0x1d1d1b, depthTest: false, transparent: true, side: THREE.DoubleSide })); cm.renderOrder = 46; cm.userData.cut = c.id; this.world.add(cm);
        for (const [p, sg] of [[g.a, -1], [g.b, 1]] as [XY, number][]) {
          const sp = labelSprite(c.label, true), q: XY = [p[0] + g.n[0] * sg * 3, p[1] + g.n[1] * sg * 3];
          sp.position.set(q[0], this.H(q[0], q[1]) + 1, -q[1]); sp.center.set(0.5, 0.5); (sp.material as THREE.SpriteMaterial).depthTest = false; sp.renderOrder = 47; sp.userData.cutLbl = c.label; this.world.add(sp);
        }
      }
      // aylana va yongʻin yoʻlagi oʻtadigan joydagilari olinmaydi (core/treespots). 06.12 (egasi): mavjud daraxt (reyestr) turgan joyga ham qoʻyilmaydi, faqat boʻsh joyga
      const exN = existTrees(doc).near, trees = streetTrees(sg.trees, endShapes(doc), siteR, fx.polys).filter(p => !exN(p));
      if (trees.length) this.world.add(...this.treeObjs(trees, this.H, st === 'arctic' ? 0xeef1ea : st === 'minimal' ? 0xd2d2d2 : this.album ? 0x9fbf86 : 0x6f9f4c).map(o => { o.userData.streetTrees = true; return o; }));
    }
    // 06.12 (egasi: «daraxt reyestri Master rejada ham koʻrinsin»): mavjud daraxtlar — toʻqroq yashil; bino ostidagilari (kesiladi) koʻrsatilmaydi
    { const ex = existTrees(doc).pts; if (ex.length && st !== 'minimal') this.world.add(...this.treeObjs(ex, this.H, st === 'arctic' ? 0xdfe6dc : this.album ? 0x6f9a63 : 0x3f6b37).map(o => { o.userData.existTrees = true; return o; })); }
    tag(1);
    // uchastka ichidagi mavjud binolar: saqlanadigan — oddiy, qolgani — buziladigan (shaffof qizil)
    if (this.ctx?.inSite.length) {
      const keep = new Set(doc.keep);
      for (const b of this.ctx.inSite) {
        const k = keep.has(b.id); if (!k && this.hideGone) continue;
        const objs = buildingMeshes([b], this.H,
          k ? new THREE.MeshLambertMaterial({ color: this.paint === 'demontaj' ? KEPT_COL : 0xffffff }) : new THREE.MeshBasicMaterial({ color: 0xd9534f, transparent: true, opacity: this.paint === 'demontaj' ? 0.32 : 0.18, depthWrite: false }),
          k ? new THREE.MeshLambertMaterial({ color: 0xe3b4a2, side: THREE.DoubleSide }) : new THREE.MeshBasicMaterial({ color: 0xd9534f, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }),
          new THREE.LineBasicMaterial({ color: k ? 0x8f8a80 : 0xc0392b, transparent: true, opacity: k ? 0.4 : 0.7 }));
        objs.forEach(o => { o.userData.cid = b.id; o.userData.kept = k; if (k) { o.castShadow = o.receiveShadow = true; } o.renderOrder = 10; this.world.add(o); });
      }
    }
    if (this.lk?.fine) {   // 22.12: Nozik — qatnov qismi va trotuar siyoh konturi; uchastkadan tashqarida atrof chizigʻi rangida
      const mk = siteMask(doc.site ? doc.site.rings.map(r => r.map(fr.toLocal)) : null), out = new THREE.Color(hexN(this.lk.ctx.line));
      addAll(this.world, fineGround(this.world.children.slice(streetN0), this.lk.fine, m => { if (mk) { outsideAs(m, mk, out); m.customProgramCacheKey = () => 'nozik-chiziq|siteOut'; } }));
      if (!this.ctx && doc.site) {
        const R = doc.site.rings.map(r => r.map(fr.toLocal)), near = (p: XY) => R.some(r => r.some((a, i) => { const b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]) < 3; })) || !pointInRing(p, R[0]);
        const m = fineAhead(doc.streets.map(s => { const ps = profileById(s.profile).parts; let o = -ps.reduce((a, p) => a + p.w, 0) / 2, l = Infinity, r = -Infinity; for (const p of ps) { const o1 = o + p.w; if (/^(qatnov|avtobus|tramvay)$/.test(p.k)) { l = Math.min(l, o); r = Math.max(r, o1); } o = o1; } return { axis: s.axis.map(fr.toLocal), l, r }; }).filter(s => s.l < s.r), near, this.H, this.lk.fine); if (m) this.world.add(m);
      }
    }
    });
    this.fxSig = JSON.stringify(this.fireCross(doc));   // refreshYards: oʻtish joylari oʻzgarsa — toʻliq yangilash
    this.ctx?.maskTrees(doc.site ? doc.site.rings[0].map(fr.toLocal) : null);
    tag(3);
    this.secBuild('garages', kG, hG, () => {
    // parkovkalar: yer osti — siyohrang uzuq kontur, yer usti — kulrang maydon
    doc.garages.forEach(gr => {
      const r = gr.ring.map(fr.toLocal);
      if (!this.inIso(r)) return;
      if (gr.kind === 'yer_usti' && (gr.stalls?.length || gr.truck)) {   // yuk hovlisi (02.11) — tirkamasiz boʻlsa ham apron chiziladi
        // modul boʻyicha: manevr boʻlaklari (toʻq asfalt), joylar (ochroq) va oq chiziqlar
        const flatG = (qs: XY[][]) => { const a: number[] = []; for (const q of qs) { if (q.length <= 4) { for (let i = 1; i + 1 < q.length; i++) a.push(q[0][0], q[0][1], 0, q[i][0], q[i][1], 0, q[i + 1][0], q[i + 1][1], 0); continue; }
          for (const t of THREE.ShapeUtils.triangulateShape(q.map(p => new THREE.Vector2(p[0], p[1])), [])) for (const k of t) a.push(q[k][0], q[k][1], 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); return g; };
        const loc = (rs: [number, number][][]) => rs.map(q => q.map(fr.toLocal));
        const S = loc(gr.stalls ?? []), A = loc(gr.aisles ?? []);
        const mat = (c: number) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
        // 09.12: qoplama — asfalt (toʻq), beton plita (och), maysali beton panjara (joylar kulrang-yashil, yoʻllar asfalt)
        const cv = gr.cover ?? 'asfalt', cA = cv === 'beton' ? 0xc2bdb2 : 0x7f8389, cS = cv === 'gazon' ? 0xa7b48f : cv === 'beton' ? 0xcdc8bd : 0x8f9399;
        const ga = new THREE.Mesh(drape(flatG(A), this.H, 0.38, this.ctx ? 8 : 1e9), mat(gr.cover ? cA : 0x8e9298)); ga.renderOrder = 6.5; ga.userData.garage = gr.id; this.world.add(ga);
        const gs = new THREE.Mesh(drape(flatG(S), this.H, 0.39, 1e9), mat(gr.cover ? cS : 0xb4b8bd)); gs.renderOrder = 6.6; gs.userData.garage = gr.id; this.world.add(gs);
        if (gr.islands?.length) { const gi = new THREE.Mesh(drape(flatG(loc(gr.islands)), this.H, 0.4, 1e9), mat(0x8fbd68)); gi.renderOrder = 6.62; gi.userData.garage = gr.id; this.world.add(gi); }
        if (gr.trees?.length) for (const o of this.treeObjs(gr.trees.map(fr.toLocal), this.H, 0x5f9444)) { o.userData.garage = gr.id; this.world.add(o); }
        // 08.12 (egasi): razmetka — joyning boʻlak tomoni ochiq; nogironlar joylari (411-band, 5 %) koʻk — oʻz binolariga eng yaqin; boʻlakda ikki yoʻnalish strelkasi
        const lp: number[] = [], zH = (p: XY) => this.H(p[0], p[1]) + 0.42;
        for (const [a, b] of markLines(S, A)) lp.push(a[0], zH(a), -a[1], b[0], zH(b), -b[1]);
        if (!gr.truck) {
          const tg = doc.buildings.filter(b => b.gen?.grp === gr.grp).flatMap(b => b.footprint.map(fr.toLocal));
          const acc = (gr.acc?.length ? gr.acc.filter(i => i < S.length) : accStalls(S, tg, gr.spaces)).map(i => S[i]);
          if (acc.length) { const m = new THREE.Mesh(drape(flatG(acc), this.H, 0.4, 1e9), mat(0x3d7cc9)); m.renderOrder = 6.65; m.userData.garage = gr.id; this.world.add(m); }
          for (const a of A) aisleArrows(a, lp, zH);
        }
        const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
        const ls = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })); ls.renderOrder = 6.7; this.world.add(ls);
        // 09.12 (egasi: «burilish radiuslari koʻrinmagan»): tashqi burchaklarda avtomobil izi R 6,2 m — toʻq sariq uzuq chiziq
        if (gr.sweeps?.length) { const sp: number[] = []; for (const w of loc(gr.sweeps)) for (let i = 0; i + 1 < w.length; i++) if (i % 2 === 0) sp.push(w[i][0], zH(w[i]) + 0.01, -w[i][1], w[i + 1][0], zH(w[i + 1]) + 0.01, -w[i + 1][1]);
          const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); const sl = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0xf08c1e })); sl.renderOrder = 6.72; this.world.add(sl); }
      } else if (gr.kind === 'kop_qavatli' && gr.stalls?.length) {
        // 05.11: koʻp qavatli avtoturargoh — tipik qavat rejasi tom ustida: yoʻlaklar, joylar, pandus (sariq) va zina-lift tugunlari
        const fine = !!this.lk?.fine, up = fine ? 0.03 : 0.3;   // 22.12: Nozik — razmetka tomga yopishadi, aks holda tom qirrasi va raqamini yopadi
        const pb = doc.buildings.find(b => b.gen?.grp === gr.grp && b.use === 'avtoturargoh'), z0 = Math.min(...r.map(p => this.H(p[0], p[1]))) + (pb ? bLevels(doc.settings, pb).top : gr.levels * doc.settings.floorHeight) + up;
        const flat = (qs: XY[][], dz: number) => { const a: number[] = []; for (const q of qs) for (let i = 1; i + 1 < q.length; i++) a.push(q[0][0], z0 + dz, -q[0][1], q[i][0], z0 + dz, -q[i][1], q[i + 1][0], z0 + dz, -q[i + 1][1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); return g; };
        const loc = (rs: [number, number][][] | undefined) => (rs ?? []).map(q => q.map(fr.toLocal));
        const mat = (c: number) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, polygonOffset: !fine, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
        const S = loc(gr.stalls), A = loc(gr.aisles), R = loc(gr.ramps), C = loc(gr.cores);
        for (const [qs, c, dz] of [[A, 0x8e9298, 0], [S, 0xc3c7cc, 0.01], [R, 0xd9a441, 0.02], [C, 0x5f6369, 0.02]] as const) { if (!qs.length) continue; const m = new THREE.Mesh(flat(qs as XY[][], dz), mat(c)); m.renderOrder = 11; m.userData.garage = gr.id; this.world.add(m); }
        const lp: number[] = [];
        for (const [a, b] of markLines(S, A)) lp.push(a[0], z0 + up, -a[1], b[0], z0 + up, -b[1]);   // 08.12: boʻlak tomoni ochiq
        for (const q of R) for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; lp.push(a[0], z0 + up, -a[1], b[0], z0 + up, -b[1]); }
        // pandus yoʻnalishi — har yoʻlak boʻylab strelka
        R.forEach((q, ri) => { const e0: XY = [(q[0][0] + q[3][0]) / 2, (q[0][1] + q[3][1]) / 2], e1: XY = [(q[1][0] + q[2][0]) / 2, (q[1][1] + q[2][1]) / 2], m0 = ri % 2 ? e1 : e0, m1 = ri % 2 ? e0 : e1, L = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]) || 1, ux = (m1[0] - m0[0]) / L, uy = (m1[1] - m0[1]) / L;
          const tip: XY = [m0[0] + ux * L * 0.75, m0[1] + uy * L * 0.75]; lp.push(m0[0] + ux * L * 0.25, z0 + up, -(m0[1] + uy * L * 0.25), tip[0], z0 + up, -tip[1]);
          for (const sg of [1, -1]) lp.push(tip[0], z0 + up, -tip[1], tip[0] - ux * 1.2 - uy * sg * 0.9, z0 + up, -(tip[1] - uy * 1.2 + ux * sg * 0.9)); });
        const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
        const ls = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })); ls.renderOrder = 11.5; this.world.add(ls);
      } else if (gr.kind === 'yer_usti') {
        const sh = new THREE.Shape(r.map(toV2)), g = drape(new THREE.ShapeGeometry(sh), this.H, 0.35, this.ctx ? 8 : 1e9);
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xa9adb3, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); m.renderOrder = 6.5; this.world.add(m);
      } else {
        // 05.11 (egasi: binafsha uzuq chiziq chekinishga oʻxshardi): yer osti — och toʻldirma, uzun shtrix va «P» belgisi
        const ug = gr.kind === 'yer_osti', col = ug ? 0x4f6b86 : 0x7a4fb0;
        if (ug) {
          const sh = new THREE.Shape(r.map(toV2)), fg = drape(new THREE.ShapeGeometry(sh), this.H, 0.3, this.ctx ? 8 : 1e9);
          const fm = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: 0x8fa3b8, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
          fm.renderOrder = 6.4; fm.userData.garage = gr.id; fm.userData.ugPark = true; this.world.add(fm);
          const c0 = centroid(r), v0 = r[0], dl = Math.hypot(c0[0] - v0[0], c0[1] - v0[1]) || 1, k = Math.min(1, 12 / dl), c: XY = [v0[0] + (c0[0] - v0[0]) * k, v0[1] + (c0[1] - v0[1]) * k], sp = labelSprite('P', true, true); sp.position.set(c[0], this.H(c[0], c[1]) + 0.8, -c[1]); sp.userData.pvMark = true; sp.visible = this.pvVisible();   // burchak yonida — daha yorligʻi bilan ustma-ust tushmasin sp.center.set(0.5, 0.5); sp.userData.ugPark = true; if (this.entryMarks) this.world.add(sp);
        }
        if (gr.stalls?.length && this.entryMarks) this.ugPlanMarks(gr, r, ug ? 0x4f6b86 : 0x7a4fb0, fr, doc.buildings.map(b => b.footprint.map(fr.toLocal)));   // 08.12: tipik sath razmetkasi — faqat reja koʻrinishida
        const l = line(densify(r, 6, true), col, 0.5, true, 8, this.H); (l.material as THREE.Material).dispose();
        l.material = new THREE.LineDashedMaterial({ color: col, dashSize: ug ? 6 : 2, gapSize: ug ? 2 : 1.5 }); l.computeLineDistances(); l.userData.ugPark = ug; this.world.add(l);
      }
    });
    // 05.11: avtoturargoh kirish-chiqish (pandus — sariq toʻrtburchak, strelka, «P») va shamollatish shaxtasi (kvadrat, «V»)
    doc.garages.forEach(gr => {
      for (const e of gr.entries ?? []) {
        const at = fr.toLocal(e.at), ring = entryRing({ at, kind: e.kind, ...(e.dir != null ? { dir: e.dir } : {}) });
        if (!this.inIso(ring)) continue;
        const z = this.H(at[0], at[1]) + 0.45, col = e.kind === 'rampa' ? 0xd9a441 : 0x5f6369;
        const sh = new THREE.Shape(ring.map(toV2)), g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, z, 0);
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 })); m.renderOrder = 12; m.userData.garage = gr.id; m.userData.entry = true; this.world.add(m);
        const lp: number[] = []; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; lp.push(a[0], z + 0.02, -a[1], b[0], z + 0.02, -b[1]); }
        if (e.kind === 'rampa') { const d = e.dir ?? 0, ux = Math.cos(d), uy = Math.sin(d), t0: XY = [at[0] - ux * 5, at[1] - uy * 5], t1: XY = [at[0] - ux * 1, at[1] - uy * 1];
          lp.push(t0[0], z + 0.02, -t0[1], t1[0], z + 0.02, -t1[1]); for (const sg of [1, -1]) lp.push(t1[0], z + 0.02, -t1[1], t1[0] - ux * 1.1 + uy * sg * 0.8, z + 0.02, -(t1[1] - uy * 1.1 - ux * sg * 0.8)); }
        const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
        const ls = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x1d1d1b })); ls.renderOrder = 12.5; ls.userData.entry = true; this.world.add(ls);
        // 05.11 (egasi: «P va V lar halaqit qilyapti»): harf belgilari Qatlamlar → Yozuvlar dan oʻchiriladi; pandus/shaxta shakli qoladi
        // 08.12 (egasi: «koʻzni qamashtirmasin, oʻz boʻlimida va faqat rejada»): sokin belgi, faqat reja koʻrinishida va «Hajmlar» qadamida
        if (this.entryMarks) { const sp = labelSprite(e.kind === 'rampa' ? 'P' : 'V', true, true); sp.position.set(at[0], z + 0.6, -at[1]); sp.userData.entry = true; sp.userData.pvMark = true; sp.visible = this.pvVisible(); this.world.add(sp); }
      }
    });
    // 02.11: temir yoʻl shoxobchasi (yuk terminali) — ikki rels (1520 mm) va shpallar
    doc.garages.forEach(gr => {
      if (!gr.spur || gr.spur.length < 2) return;
      const P = gr.spur.map(fr.toLocal), v: number[] = [];
      for (let i = 1; i < P.length; i++) {
        const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy, ny = ux;
        for (const k of [-0.76, 0.76]) v.push(a[0] + nx * k, this.H(a[0], a[1]) + 0.5, -(a[1] + ny * k), b[0] + nx * k, this.H(b[0], b[1]) + 0.5, -(b[1] + ny * k));
        for (let t = 0; t <= L; t += 1.8) { const x = a[0] + ux * t, y = a[1] + uy * t, z = this.H(x, y) + 0.46; v.push(x - nx * 1.3, z, -(y - ny * 1.3), x + nx * 1.3, z, -(y + ny * 1.3)); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: plain ? 0x6a6a6a : 0x5a4a3c })); m.renderOrder = 6.8; m.userData.spur = gr.id; this.world.add(m);
    });
    });
    tag(2);
    doc.buildings.forEach((b, bi) => {
      const c = bk.hit.get(b.id); if (c) { addAll(this.world, c.objs); return; }
      const n0 = this.world.children.length; this.buildTagged(doc, bi, B); this.bCache.set(b.id, { k: bk.keys[bi], objs: this.world.children.slice(n0) });
    });
    this.drawDocks(doc, fr);
    // antiseysmik choklar (QMQ 2.01.03-19, 3.1.3): tegib turgan seksiyalar orasidagi devor — qizil chiziq (tom va yer sathida)
    if (this.lk?.fine && !this.aptView) {   // 22.12: Nozik — seksiya choki qizil emas, ingichka siyoh
      const m = fineSeams(doc.buildings.flatMap((b, i) => (flat(b) && SM[smOf.get(b.id)!] ? [{ p: W[i], s: SM[smOf.get(b.id)!], tom: shapeOf(b.roof) !== 'tekis' }] : [])), this.lk.fine); if (m) { m.userData.layer = 2; m.userData.joint = true; this.world.add(m); }
    } else if ((doc.settings.seismic ?? 0) >= 7 && !this.aptView) {
      const JC = 0xd9534f, fl = doc.buildings.filter(flat);
      fl.forEach((b, i) => { const sm = SM[i], pr = P3[doc.buildings.indexOf(b)]; if (!sm || !pr) return;
        sm.edgeTop.forEach((t, k) => { if (t === -Infinity) return; const a = pr.ring[k], c = pr.ring[(k + 1) % pr.ring.length];
          for (const z of [pr.base + 0.5, Math.min(pr.top, t) + 0.25]) { const l = line([a, c], JC, 0, false, 9, () => z, true); l.userData.layer = 2; l.userData.joint = true; this.world.add(l); } }); });
    }
    // 31.10: avtomatik choklar sxemasi (inspektorda «Antiseysmik chok» / «Choklar sxemasi»): chok chiziqlari yer va tom sathida + devor
    if (!this.aptView && doc.buildings.some(b => b.joint)) {
      const lim = lenLimit(doc.settings.construct ?? 'monolit', doc.settings.seismic, projNorm(doc)), v: number[] = [];
      doc.buildings.forEach((b, i) => { if (!b.joint) return; const pr = P3[i]; if (!pr) return;
        const o = jointOpt(b, doc.buildings, fr.toLocal, doc.settings.construct ?? 'monolit');
        for (const [a, c] of jointScheme(pr.ring, lim, o.area, o.avoid, projCut(doc.settings.construct ?? 'monolit', projNorm(doc))).cuts) {
          v.push(a[0], pr.top + 0.15, -a[1], c[0], pr.top + 0.15, -c[1]);   // tom sathida (ustidagi minoralar ostida koʻrinmaydi)
          for (const p of [a, c]) v.push(p[0], pr.base, -p[1], p[0], pr.top + 0.15, -p[1]);
        } });
      const fc = v.length && this.lk?.fine ? fineCuts(v, this.lk.fine) : null;   // 22.12: Nozik — ingichka siyoh
      if (fc) { fc.userData.layer = 2; fc.userData.jointScheme = true; this.world.add(fc); }
      else if (v.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); const ls = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xd9534f })); ls.renderOrder = 9; ls.userData.layer = 2; ls.userData.jointScheme = true; this.world.add(ls); }
    }
    if (this.isoLocal || this.aptView) this.isoGhosts(doc, fr, fh);
    if (this.lk?.fine && !this.aptView) this.fineNums(doc, B);
    else if (this.floorLabels) doc.buildings.forEach(b => {
      const r = b.footprint.map(fr.toLocal); if (area(r) < 40 || !this.inIso(r)) return;
      const c = centroid(r), top = Math.min(...r.map(p => this.H(p[0], p[1]))) + bLevels(doc.settings, b).top;
      // qiya tomda — tizma ustida (aks holda raqam tom ichida qoladi)
      // tutash seksiyalar yaxlit tomida (arka ham) — guruh tizmasi balandligi
      const gr = this.bctx?.GR.get(b.id), rh = gr ? gr.h : roofFloors(b) ? roofRise(roofFloors(b), doc.settings.floorHeight, shapeOf(b.roof)) : roofFloors(b) ? roofRise(roofFloors(b), 3, shapeOf(b.roof)) : b.roof === 'ikki' || b.roof === 'tort' || b.roof === 'bir' ? Math.max(0, ...(roofParts(r, b.roof) ?? []).map(q => q.h)) : 0;
      const sp = labelSprite(String((b.z0 ?? 0) + b.floors), true); sp.position.set(c[0], top + rh + 2, -c[1]); sp.userData.floorLbl = true; sp.userData.lblBid = b.id; this.world.add(sp);
    });
    tag(3);
    // 09.12: uslub/tanlov oʻzgarmagan boʻlsa — restyle faqat yangi obyektlarga (keshdan qaytganlari allaqachon uslubda)
    { const rk: unknown[] = [this.lk, this.selected, this.selBlock, B.focus, this.gsc, this.style, this.paint];
      const same = Scene3D.sameKey(rk, this.restyleKey); this.restyleKey = rk;
      this.restyle(same && this.reused.size ? this.world.children.filter(o => !this.reused.has(o)) : this.world.children); }
    this.reused.clear();
    this.syncFog(doc); this.syncBaseVis();
    if (this.liveSh) this.syncShadowCatcher();
    this.invalidate();
  }

  /**
   * 11.11 (L9, video yozishda: 6-qadamda soyalar yerga, hovliga va qoʻshni binolarga tushmasdi — faqat fasadlar yorugʻ/qorongʻi).
   * Sabab: kontekst bilan yer tekisligi relyef ostiga tushadi, yerdagi hamma qatlam (OSM, dahalar, koʻchalar, hovli) MeshBasic —
   * soya qabul qilmaydi; binolarda receiveShadow yoʻq edi. Yechim (faqat «Quyosh va shamol» qadamida): relyefga yopishgan
   * ShadowMaterial «soya ushlagich» (yer qatlamlari ustida, binolar ostida) va binolar soya qabul qiladi.
   */
  private liveSh = false;
  private shCatch: THREE.Mesh | null = null;
  setLiveShadows(on: boolean): void { if (this.liveSh === on) return; this.liveSh = on; this.syncShadowCatcher(); this.invalidate(); }
  private syncShadowCatcher(): void {
    if (this.shCatch) { this.scene.remove(this.shCatch); this.shCatch.geometry.dispose(); (this.shCatch.material as THREE.Material).dispose(); this.shCatch = null; }
    const recv = (o: THREE.Object3D) => { const m = o as THREE.Mesh; if (!m.isMesh || !m.castShadow) return; const mats = Array.isArray(m.material) ? m.material : [m.material]; if (mats.some(x => x instanceof THREE.MeshBasicMaterial)) return;
      if (m.userData.recv0 == null) m.userData.recv0 = m.receiveShadow; m.receiveShadow = this.liveSh || !!m.userData.recv0; };
    this.world.traverse(recv); this.ctx?.group.traverse(recv);
    if (!this.liveSh) return;
    const r = Math.max(300, this.sun.shadow.camera.right || 400);
    const g = drape(new THREE.PlaneGeometry(2 * r, 2 * r, 1, 1), this.H, 0.9, 10);
    // 07.12 (R1): soya kuchi — uslubdan (Yengil deyarli soyasiz, Shtrix — soyasiz)
    const m = new THREE.Mesh(g, new THREE.ShadowMaterial({ opacity: this.lk ? this.lk.shadow * 1.5 : 0.3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: this.lk?.fine ? -1 : -8, polygonOffsetUnits: -8 }));   // Nozik: −8 koʻcha sathidan qaraganda soyani bino devoriga chiqarib yuborardi
    m.receiveShadow = true; m.renderOrder = this.lk?.fine ? 9.9 : 8; m.name = 'soya'; m.userData.shadowCatcher = true;   // Nozik: koʻcha yuzalari ham shaffof oʻtishda — soya ulardan keyin
    withSiteFog(m.material, this.fogU);   // 09.12: atrof soyalari ham tumanda soʻnadi (sfgM.w = 0 — uslubsiz rejimda taʼsiri yoʻq)
    this.scene.add(m); this.shCatch = m;
  }

  /** Chizilayotgan shakl (koʻk chiziq + nuqtalar) */
  /** labels — har kesma uzunligi chiziqning oʻzida (chizgʻich, chizish) */
  setPreview(pts: XY[], closed = false, labels = false, rings: XY[][] = []): void {
    disposeGroup(this.prev);
    // 05.11: qoʻshimcha yopiq halqalar (chiziq boʻylab seksiyalar chegarasi)
    for (const r of rings) if (r.length >= 3) this.prev.add(line(densify(r, 10, true), C.preview, 0.5, true, 20, this.H, false));
    if (pts.length) {
      this.prev.add(line(densify(pts, 10, closed), C.preview, 0.5, closed, 20, this.H, false));
      const dots = new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p[0], this.H(p[0], p[1]) + 0.5, -p[1]))), new THREE.PointsMaterial({ color: C.preview, size: 7, sizeAttenuation: false, depthTest: false, transparent: true }));
      dots.renderOrder = 21; this.prev.add(dots);
      if (labels) {
        const n = closed ? pts.length : pts.length - 1;
        for (let i = 0; i < n; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue;
          const sp = labelSprite(`${(Math.round(L * 10) / 10).toString().replace('.', ',')} m`, true), m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          sp.position.set(m[0], this.H(m[0], m[1]) + 0.8, -m[1]); sp.center.set(0.5, 0.5); (sp.material as THREE.SpriteMaterial).depthTest = false; this.prev.add(sp);
        }
        if (closed && pts.length >= 3) { const c = centroid(pts), sp = labelSprite(`${Math.round(area(pts)).toLocaleString('ru-RU')} m²`); sp.position.set(c[0], this.H(c[0], c[1]) + 0.8, -c[1]); sp.center.set(0.5, 0.5); this.prev.add(sp); }
      }
    }
    this.invalidate();
  }
  /** yopishish belgisi (kursor ostida): nuqta — uch, halqa — qirra */
  setSnapMark(p: XY | null, kind: 'uch' | 'qirra' = 'uch'): void {
    if (this.snapMark) { this.scene.remove(this.snapMark); (this.snapMark.material as THREE.Material).dispose(); this.snapMark.geometry.dispose(); this.snapMark = null; }
    if (p) {
      const g = kind === 'uch' ? new THREE.RingGeometry(0.9, 1.3, 24) : new THREE.RingGeometry(0.5, 0.75, 24); g.rotateX(-Math.PI / 2);
      this.snapMark = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: kind === 'uch' ? 0xd9534f : 0x2a6fb0, depthTest: false, transparent: true, side: THREE.DoubleSide })); this.snapMark.position.set(p[0], this.H(p[0], p[1]) + 0.6, -p[1]); this.snapMark.renderOrder = 60; this.scene.add(this.snapMark);
    }
    this.invalidate();
  }
  private snapMark: THREE.Mesh | null = null;
  /** 05.11: sudrash paytidagi oʻlcham yozuvi (devor yonida «15,0 → 18,5 m (+3,5)»); text — e2e uchun ham */
  dragText: string | null = null;
  private dragLbl: THREE.Sprite | null = null;
  setDragLabel(at: XY | null, text = '', anchor: 'past' | 'markaz' = 'markaz'): void {
    if (this.dragLbl) { this.scene.remove(this.dragLbl); (this.dragLbl.material as THREE.SpriteMaterial).map?.dispose(); (this.dragLbl.material as THREE.Material).dispose(); this.dragLbl = null; }
    this.dragText = at ? text : null;
    if (at && text) {
      const sp = labelSprite(text, true); sp.position.set(at[0], this.H(at[0], at[1]) + 1.2, -at[1]); sp.center.set(0.5, anchor === 'past' ? 1 : 0.5); (sp.material as THREE.SpriteMaterial).depthTest = false; sp.renderOrder = 120;
      this.dragLbl = sp; this.scene.add(sp);
    }
    this.invalidate();
  }

  /** 09.12 (egasi): atrof hududi belgilanayotganda hududdan tashqari xiralashadi — ring atrofida 30 km qora parda, ichi teshik */
  private dimOut: THREE.Mesh | null = null;
  /** 11.12 (egasi): «Mavjud koʻchalar» roʻyxatida tanlangan koʻcha — cheklovdagi qabriston kabi: butun sahna bir tekis qorongʻu parda ostida
   *  (atrofida ochiq teshik yoʻq), faqat koʻchaning oʻzi parda ustida yorqin koʻk tasma (nomi — sahna ustidagi yorliqda, editor) */
  private roadFocus: THREE.Object3D[] = [];
  setRoadFocus(lines: XY[][] | null): void {
    for (const o of this.roadFocus) { this.scene.remove(o); const m = o as THREE.Mesh; m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
    this.roadFocus = [];
    const pts = (lines ?? []).flat();
    if (pts.length >= 2) {
      const mat = (color: number, op: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      const E = 30000, g0 = new THREE.PlaneGeometry(2 * E, 2 * E); g0.rotateX(-Math.PI / 2); g0.translate(cx, this.H(cx, cy) + 40, -cy);
      const veil = new THREE.Mesh(g0, mat(0x14171c, 0.55)); veil.renderOrder = 20; veil.name = 'koʻcha-parda';
      // tasma: har kesma — toʻrtburchak, burilishlar — doira (oʻq yer ustida, parda ostida emas — chuqurlik tekshiruvisiz)
      const v: number[] = [], w = 9, h = (x: number, y: number) => this.H(x, y) + 1;
      for (const P of lines!) for (let i = 0; i + 1 < P.length; i++) {
        const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1e-6) continue;
        const nx = -dy / L * w / 2, ny = dx / L * w / 2, Q = [[a[0] + nx, a[1] + ny], [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [a[0] + nx, a[1] + ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]];
        for (const q of Q) v.push(q[0], h(q[0], q[1]), -q[1]);
      }
      for (const P of lines!) for (const a of P) for (let k = 0; k < 10; k++) { const t0 = k / 10 * Math.PI * 2, t1 = (k + 1) / 10 * Math.PI * 2, z = h(a[0], a[1]); v.push(a[0], z, -a[1], a[0] + Math.cos(t0) * w / 2, z, -(a[1] + Math.sin(t0) * w / 2), a[0] + Math.cos(t1) * w / 2, z, -(a[1] + Math.sin(t1) * w / 2)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      const band = new THREE.Mesh(g, mat(0x3d8bff, 1)); band.renderOrder = 21;
      this.roadFocus.push(veil, band);
      for (const o of this.roadFocus) this.scene.add(o);
    }
    this.invalidate();
  }
  /** 22.12 (koʻcha lentasi, ui/kochalenta.ts): profil koʻchaning oʻzida tahrirlanayotganda zonalar yoʻl ustida tasma boʻlib turadi.
   *  z — oʻqdan siljish (chap tomon musbat, m) [a, b] va rangi; yon — yoritilgan zona; toliq — hamma zona oʻz rangida (hujjatga hali yozilmagan
   *  oʻzgarish), aks holda faqat yoritilgani. Obyektlar `world` da emas (hujjat yangilansa oʻchmaydi), rasm va varaqqa tushmaydi */
  private lenta = new THREE.Group();
  setLenta(axes: XY[][], z: { a: number; b: number; c: string }[], yon: number, toliq: boolean): void {
    for (const o of [...this.lenta.children] as THREE.Mesh[]) { this.lenta.remove(o); o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    if (axes.length && z.length) {
      if (!this.lenta.parent) { this.lenta.name = 'kocha-lentasi'; this.scene.add(this.lenta); }
      const tasma = (i: number, rang: string | number, op: number, lift: number, tartib: number): void => {
        const v: number[] = [], h = (p: XY): number => this.H(p[0], p[1]) + lift;
        for (const ax of axes) { const D = this.ctx ? densify(ax, 8) : ax, A = offsetLine(D, z[i].a), B = offsetLine(D, z[i].b); for (let k = 1; k < D.length; k++) for (const p of [A[k - 1], A[k], B[k], A[k - 1], B[k], B[k - 1]]) v.push(p[0], h(p), -p[1]); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: rang, transparent: op < 1, opacity: op, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -tartib, polygonOffsetUnits: -tartib })); m.renderOrder = tartib; this.lenta.add(m);
      };
      if (toliq) z.forEach((q, i) => tasma(i, q.c, 1, 0.34, 9.7));
      if (z[yon]) tasma(yon, 0x4c5bd4, toliq ? 0.42 : 0.5, 0.4, 9.8);
    }
    this.invalidate();
  }
  /** Sahnani yer boʻylab surish: ekrandagi (x, y) ostidagi yer nuqtasi (dx, dy) px ga koʻchadi. Burchak va masshtab oʻzgarmaydi */
  surEkran(x: number, y: number, dx: number, dy: number, ms = 360): void {
    const p = this.pick(x, y), q = this.pick(x + dx, y + dy); if (!p || !q) return;
    const vx = p[0] - q[0], vz = q[1] - p[1], L = Math.hypot(vx, vz); if (L < 0.05 || L > 4000) return;
    const t0 = performance.now(), n = ++this.surN; let bor = 0;
    if (ms > 0) this.renderer.domElement.addEventListener('pointerdown', () => { if (n === this.surN) this.surN++; }, { once: true, capture: true });   // qoʻl sahnaga tegsa — toʻxtaydi
    const qadam = (t: number): void => {
      if (n !== this.surN) return; const k = ms <= 0 ? 1 : Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - (1 - k) ** 3, d = e - bor; bor = e;
      this.cam.position.x += vx * d; this.cam.position.z += vz * d; this.ctl.target.x += vx * d; this.ctl.target.z += vz * d; this.ctl.update(); this.invalidate();
      if (k < 1) requestAnimationFrame(qadam);
    };
    if (ms <= 0) qadam(t0); else requestAnimationFrame(qadam);
  }
  private surN = 0;
  setOutsideDim(ring: XY[] | null): void {
    if (this.dimOut) { this.scene.remove(this.dimOut); this.dimOut.geometry.dispose(); (this.dimOut.material as THREE.Material).dispose(); this.dimOut = null; }
    if (ring && ring.length >= 3) {
      const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length, cy = ring.reduce((a, p) => a + p[1], 0) / ring.length, R = 30000;
      const sh = new THREE.Shape([new THREE.Vector2(cx - R, cy - R), new THREE.Vector2(cx + R, cy - R), new THREE.Vector2(cx + R, cy + R), new THREE.Vector2(cx - R, cy + R)]);
      sh.holes.push(new THREE.Path(ring.map(p => new THREE.Vector2(p[0], p[1]))));
      const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x141414, transparent: true, opacity: 0.32, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
      m.position.y = 2; m.renderOrder = 15; m.name = 'atrof-parda'; this.dimOut = m; this.scene.add(m);
    }
    this.invalidate();
  }

  /** Tahrirlash tutqichlari (koʻcha uchlari, blok burchaklari): v — tutqich, m — oraliq (yangi nuqta qoʻshish) */
  private handles: THREE.Points[] = [];
  private static dotTex: THREE.Texture | null = null;
  private static dotTex2: THREE.Texture | null = null;
  /** v — nuqta tutqichlari, m — oraliq (yangi nuqta), fl — qavat tutqichi (bino tepasida, toʻq sariq) */
  setHandles(v: XY[], m: XY[] = [], fl: { c: XY; z: number } | null = null, sel: XY | null = null): void {
    for (const p of this.handles) { this.scene.remove(p); p.geometry.dispose(); (p.material as THREE.Material).dispose(); }   // Line ham shu roʻyxatda (geometry/material bir xil)
    this.handles = [];
    if (!Scene3D.dotTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; x.beginPath(); x.arc(32, 32, 26, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 9; x.strokeStyle = '#2a6fb0'; x.stroke(); Scene3D.dotTex = new THREE.CanvasTexture(c); Scene3D.dotTex.colorSpace = THREE.SRGBColorSpace; }
    const mk = (pts: XY[], size: number, op: number) => {
      if (!pts.length) return;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(p => [p[0], this.H(p[0], p[1]) + 0.8, -p[1]]), 3));
      const o = new THREE.Points(g, new THREE.PointsMaterial({ size, sizeAttenuation: false, map: Scene3D.dotTex, transparent: true, opacity: op, depthTest: false, alphaTest: 0.1 }));
      o.renderOrder = 70; o.name = 'tutqich'; this.scene.add(o); this.handles.push(o);
    };
    mk(m, 9, 0.55); mk(v, 14, 1); if (sel) mk([sel], 24, 1);   // tanlangan nuqta — kattaroq (31.10)
    if (fl) {
      if (!Scene3D.dotTex2) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; x.beginPath(); x.arc(32, 32, 26, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 9; x.strokeStyle = '#d9822b'; x.stroke(); x.fillStyle = '#d9822b'; x.beginPath(); x.moveTo(32, 14); x.lineTo(42, 26); x.lineTo(22, 26); x.fill(); x.beginPath(); x.moveTo(32, 50); x.lineTo(42, 38); x.lineTo(22, 38); x.fill(); Scene3D.dotTex2 = new THREE.CanvasTexture(c); Scene3D.dotTex2.colorSpace = THREE.SRGBColorSpace; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([fl.c[0], fl.z, -fl.c[1]], 3));
      const o = new THREE.Points(g, new THREE.PointsMaterial({ size: 22, sizeAttenuation: false, map: Scene3D.dotTex2, transparent: true, depthTest: false, alphaTest: 0.1 }));
      o.renderOrder = 71; o.name = 'tutqich'; this.scene.add(o); this.handles.push(o);
      // tutqichdan tomgacha ingichka chiziq
      const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(fl.c[0], fl.z - 1.5, -fl.c[1]), new THREE.Vector3(fl.c[0], fl.z, -fl.c[1])]);
      const ln = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xd9822b, depthTest: false, transparent: true })); ln.renderOrder = 70; ln.name = 'tutqich'; this.scene.add(ln); this.handles.push(ln as unknown as THREE.Points);
    }
    this.invalidate();
  }

  /** Kamerani hujjatdagi obyektlarga moslash */
  frameDoc(doc: Project, extra: LngLat[] = []): void {
    const fr = frame(doc.origin), pts: XY[] = extra.map(fr.toLocal);
    doc.site?.rings.forEach(r => r.forEach(p => pts.push(fr.toLocal(p))));
    doc.buildings.forEach(b => b.footprint.forEach(p => pts.push(fr.toLocal(p))));
    if (!pts.length) return;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, size = Math.max(80, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    this.frameAt(cx, cy, size);
    if (this.viewInset.bottom != null && this.cam === this.ortho) this.sigdir(pts.map(p => [p[0], p[1], this.H(p[0], p[1])]), 0, 0.05);   // telefon va planshet: ochiq qismga
  }

  /** Hisobot uchun uch koʻrinish (reja, akso, perspektiva) — loyihaga moslab; joriy kamera keyin tiklanadi */
  captureViews(doc: Project): Record<'plan' | 'axo' | 'persp', string> {
    const mode = this.mode, t = this.ctl.target.clone(), pp = this.persp.position.clone(), op = this.ortho.position.clone(), os = this.ortho.userData.s, oz = this.ortho.zoom;
    const out = {} as Record<'plan' | 'axo' | 'persp', string>, vi = this.viewInset; this.viewInset = { left: 0, right: 0 };   // hisobot rasmi panel oʻrnini tashlab ketmaydi
    this.forceFull = true; this.applyLite(); this.refreshLod(); this.syncShadowSize();
    for (const m of ['plan', 'axo', 'persp'] as const) { this.setView(m); this.frameDoc(doc); { const c = this.rcam(); this.fitSprites(c); this.renderer.shadowMap.needsUpdate = true; this.renderer.render(this.scene, c); } out[m] = this.renderer.domElement.toDataURL('image/jpeg', 0.9); }
    this.viewInset = vi; this.setView(mode); this.ctl.target.copy(t); this.persp.position.copy(pp); this.ortho.position.copy(op); this.ortho.userData.s = os; this.ortho.zoom = oz; this.capOrtho();
    this.forceFull = false; this.applyLite(); this.refreshLod(); this.syncShadowSize();
    this.resize(); this.ctl.update(); this.invalidate();
    return out;
  }

  /** Markazga (0,0) qarab, radius `r` m ni koʻrsatish */
  frameRadius(r: number): void { if (r > 0) this.frameAt(0, 0, 2 * r); }
  /** Ekranning yarim eni (m, yer tekisligida) — dunyo xaritasi bilan bir xil masshtab uchun */
  viewHalfWidth(): number {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    if (this.cam === this.ortho) return ((this.ortho.userData.s as number) || 200) / (this.ortho.zoom || 1) * w / h;
    return this.persp.position.distanceTo(this.ctl.target) * Math.tan(THREE.MathUtils.degToRad(this.persp.fov / 2)) * w / h;
  }
  /** (x, y) ekran markazida, ekran yarim eni ≈ halfW metr (dunyo xaritasidan qaytishda — sakrashsiz) */
  frameView(x: number, y: number, halfW: number): void {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1, a = w / h, hw = Math.max(40, Math.min(halfW, 15000));
    this.frameAt(x, y, this.mode === 'persp' ? hw / (a * Math.tan(THREE.MathUtils.degToRad(this.persp.fov / 2)) * 1.6) : hw / (a * 0.72));
  }
  /** Loyiha markazi d ga (eski mahalliy koordinatada) koʻchdi — kamera va fon xaritasi yerda joyida qoladi */
  shiftOrigin(d: XY): void {
    const v = new THREE.Vector3(-d[0], 0, d[1]);
    this.ctl.target.add(v); this.persp.position.add(v); this.ortho.position.add(v);
    this.baseMap?.mesh.position.add(v);
    this.ctl.update(); this.invalidate(); this.onView?.();
  }

  /** Ekranning panellar yopgan qismi (px): moslashda loyiha koʻrinadigan qismning markaziga qoʻyiladi */
  viewInset: { left: number; right: number; top?: number; bottom?: number } = { left: 0, right: 0 };
  /** 23.12 (telefon va planshet): nuqtalarni [x, y, balandlik] ekranning ochiq qismiga (viewInset dan tashqari) sigʻdirish, joriy burchakda.
   *  Faqat Reja va Akso (ortogonal kamera). ms > 0 — silliq; qoʻl tegsa toʻxtaydi. Qaytaradi: ekran yarim balandligi, m */
  sigdir(pts: [number, number, number][], ms = 0, chet = 0.06): number {
    if (this.cam !== this.ortho || !pts.length) return 0;
    const W = this.host.clientWidth || 1, H = this.host.clientHeight || 1, I = this.viewInset, t = I.top ?? 0, b = I.bottom ?? 0;
    const fwd = new THREE.Vector3(); this.ortho.getWorldDirection(fwd);
    const R = new THREE.Vector3().crossVectors(fwd, this.ortho.up).normalize(), U = new THREE.Vector3().crossVectors(R, fwd).normalize(), T0 = this.ctl.target;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity; const q = new THREE.Vector3();
    for (const p of pts) { q.set(p[0], p[2], -p[1]).sub(T0); const u = q.dot(R), v = q.dot(U); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const fw = Math.max(80, W - I.left - I.right) * (1 - 2 * chet), fh = Math.max(80, H - t - b) * (1 - 2 * chet);
    const wpp = Math.max((u1 - u0) / fw, (v1 - v0) / fh, 0.02), half = Math.max(12, wpp * H / 2), k = 2 * half / H;
    this.surKamera(R.multiplyScalar((u0 + u1) / 2 - (I.left - I.right) / 2 * k).add(U.multiplyScalar((v0 + v1) / 2 - (b - t) / 2 * k)), half, ms);
    return half;
  }
  /** Kamerani d ga surish va yarim balandlikni half ga keltirish (ortogonal) */
  surKamera(d: THREE.Vector3, half: number, ms = 0): void {
    const n = ++this.surN, z0 = this.ctl.target.clone(), c0 = this.ortho.position.clone(), h0 = ((this.ortho.userData.s as number) || 200) / (this.ortho.zoom || 1);
    const qoy = (e: number): void => {
      this.ctl.target.copy(z0).addScaledVector(d, e); this.ortho.position.copy(c0).addScaledVector(d, e);
      this.ortho.userData.s = h0 * Math.pow(half / h0, e); this.ortho.zoom = 1; this.capOrtho();
      const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1, s = this.ortho.userData.s as number;
      Object.assign(this.ortho, { left: -s * w / h, right: s * w / h, top: s, bottom: -s }); this.ortho.updateProjectionMatrix(); this.ctl.update(); this.invalidate(false); this.onView?.();
    };
    if (ms <= 0) { qoy(1); return; }
    this.renderer.domElement.addEventListener('pointerdown', () => { if (n === this.surN) this.surN++; }, { once: true, capture: true });
    let t0 = 0; const kadr = (t: number): void => { if (n !== this.surN) return; t0 ||= t; const x = Math.min(1, (t - t0) / ms); qoy(x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2); if (x < 1) requestAnimationFrame(kadr); }; requestAnimationFrame(kadr);
  }
  /** Tasvirni ekranda px ga tepaga surish (varaq koʻtarilganda ochiq qism markazi joyida qoladi) */
  surEkranda(px: number): void {
    if (this.cam !== this.ortho) return; const f = new THREE.Vector3(); this.ortho.getWorldDirection(f); const U = new THREE.Vector3().crossVectors(new THREE.Vector3().crossVectors(f, this.ortho.up).normalize(), f).normalize(), half = ((this.ortho.userData.s as number) || 200) / (this.ortho.zoom || 1);
    this.surKamera(U.multiplyScalar(-px * 2 * half / (this.host.clientHeight || 1)), half);
  }
  /** Yer boʻylab dx, dy metrga surish */
  surYer(dx: number, dy: number, half: number, ms = 0): void { this.surKamera(new THREE.Vector3(dx, 0, -dy), half, ms); }
  /** Ochiq qism markazidagi yer nuqtasi va ekran yarim balandligi (ortogonal) */
  ochiqMarkaz(): { p: XY; half: number } | null {
    if (this.cam !== this.ortho) return null;
    const r = this.renderer.domElement.getBoundingClientRect(), I = this.viewInset, x = r.left + I.left + (r.width - I.left - I.right) / 2, y = r.top + (I.top ?? 0) + (r.height - (I.top ?? 0) - (I.bottom ?? 0)) / 2;
    const p = this.pick(x, y); return p ? { p, half: ((this.ortho.userData.s as number) || 200) / (this.ortho.zoom || 1) } : null;
  }
  private frameAt(cx: number, cy: number, size: number): void {
    const t = new THREE.Vector3(cx, this.H(cx, cy), -cy), dist = size * 1.6;
    this.ctl.target.copy(t);
    if (this.mode === 'persp') this.persp.position.copy(t).add(new THREE.Vector3(-0.55, 0.62, 0.75).normalize().multiplyScalar(dist));
    else {
      const dir = this.mode === 'plan' ? new THREE.Vector3(0, 1, 0.0001) : new THREE.Vector3(-1, 1.15, 1).normalize();
      this.ortho.position.copy(t).add(dir.multiplyScalar(3000)); this.ortho.userData.s = dist * 0.45; this.ortho.zoom = 1; this.capOrtho();
    }
    this.resize();
    // chap/oʻng panellar ostida qolmasin: kamera va nishon ekran boʻylab (inset.left − inset.right) / 2 px ga suriladi
    const shiftPx = (this.viewInset.left - this.viewInset.right) / 2, hpx = this.host.clientHeight || 1;
    if (Math.abs(shiftPx) > 1) {
      const cam = this.cam, wpp = cam === this.ortho ? 2 * ((this.ortho.userData.s as number) || 200) / hpx : 2 * dist * Math.tan(this.persp.fov * Math.PI / 360) / hpx;
      const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); const right = new THREE.Vector3().crossVectors(fwd, cam.up).normalize();
      const d = right.multiplyScalar(-shiftPx * wpp); this.ctl.target.add(d); cam.position.add(d);
    }
    this.ctl.update(); this.invalidate();
  }

  /** Import qilingan binolar bilan ustma-ust tushgan OSM binolari — dublikat chizilmasin (hujjatdagi «removed» dan alohida) */
  /** 18.11 (T2a): atrof kalitining qismlari — asos (yuklangan maʼlumot, markaz, sozlama, uchastka), yoʻllar, olib tashlangan binolar */
  private ctxBase = ''; private ctxRoad = ''; private ctxBld = '';
  private hideOsm = new Set<number>();
  private hideOsmKey = '';
  /** true — kontekstni qayta qurish kerak (chaqiruvchi setContext ni qayta chaqiradi) */
  setHiddenOsm(ids: number[]): boolean {
    const k = ids.slice().sort((a, b) => a - b).join(',');
    if (k === this.hideOsmKey) return false;
    this.hideOsm = new Set(ids); this.hideOsmKey = k; return true;
  }

  /** Kontekstni oʻrnatish (null — olib tashlash). Loyiha markazi yoki koʻrinish sozlamalari oʻzgarsa qayta quriladi. */
  async setContext(b: ContextBundle | null, doc: Project): Promise<void> {
    this.stopLong();
    // 11.11: grafika shablonida xarita qatlami — shablonning och vektor foni (sputnik — faqat qoʻlda, cs.gsSat); «Asl uslub»da — cs.base
    const { gsSat: _gs, ...cs0 } = doc.context, cs = { ...cs0, base: sceneBase(doc.gstyle, doc.context) };
    const adopted = [...doc.streets.filter(x => x.osm != null).map(x => x.osm!), ...(doc.removedRoads ?? [])];
    const baseKey = b ? `${b.fetched}|${b.terrain?.topo?.id ?? ''}|${JSON.stringify(doc.topo?.fit ?? null)}|${b.terrain?.pads ? JSON.stringify(doc.pads ?? []) : ''}|${doc.origin.join(',')}|${JSON.stringify(cs)}|${JSON.stringify(doc.site)}` : '';
    const roadKey = `${adopted.join(',')}|${JSON.stringify(doc.roadEdits ?? [])}`, bldKey = `${(doc.removed ?? []).join(',')}|${this.hideOsmKey}`;
    const key = b ? `${baseKey}|${roadKey}|${bldKey}` : '';
    if (key === this.ctxKey) return;
    // 18.11 (T2a, egasi: «yoʻllar generatsiyasida qotadi»): faqat yoʻl tahriri / loyihaga olingan yoʻl yoki olib tashlangan bino oʻzgarsa —
    // butun atrof (yer, suv, yashillik, daraxtlar) va 4096² soya xaritasi qayta yaratilmaydi: faqat shu qatlam almashtiriladi.
    // Yoʻl oʻzgarishida loyiha sahnasi (update) bu yerda chizilmaydi — onChange uni baribir chizadi (oldin ikki marta chizilardi)
    if (b && this.ctx && baseKey === this.ctxBase) {
      this.ctxKey = key; this.bundle = b;
      const roads = roadKey !== this.ctxRoad, blds = bldKey !== this.ctxBld;
      if (roads) this.ctx.rebuild('roads', new Set(adopted), b);
      if (blds) this.ctx.rebuild('blds', new Set([...(doc.removed ?? []), ...this.hideOsm]), b);
      this.ctxRoad = roadKey; this.ctxBld = bldKey;
      if (this.album || this.gsc) this.applyStyle();
      if (this.iso || this.aptView) this.applyIsoCtx();
      this.invalidate(true);
      if (blds) this.update(doc);   // uchastka ichidagi mavjud binolar (inSite) roʻyxati oʻzgargan boʻlishi mumkin
      return;
    }
    this.ctxKey = key; this.bundle = b; this.ctxBase = baseKey; this.ctxRoad = roadKey; this.ctxBld = bldKey;
    if (this.ctx) { this.scene.remove(this.ctx.group); this.ctx.dispose(); this.ctx = null; }
    if (!b) { this.ctxSat = false; this.H = () => 0; this.setSatLayer(null, doc.origin); this.grid.forEach(g => g.visible = !this.baseMap); this.syncBaseVis(); this.update(doc); return; }
    const fr = frame(doc.origin);
    // relyef markazi — loyiha markazi (kontekst keshi boshqa markazda olingan boʻlishi mumkin)
    const base = terrainSampler(cs.layers.relief ? b.terrain : null);
    const off = frame(b.center).toLocal(doc.origin), h0 = base(off[0], off[1]);
    this.H = (x, y) => base(x + off[0], y + off[1]) - h0;
    let tex: THREE.Texture | null = null;
    if (cs.base === 'sputnik' && b.imagery) {
      if (this.tex?.blob !== b.imagery.image) {
        this.tex?.t.dispose();
        const url = URL.createObjectURL(b.imagery.image);
        try { const t = await new THREE.TextureLoader().loadAsync(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.tex = { blob: b.imagery.image, t }; }
        finally { URL.revokeObjectURL(url); }
        if (key !== this.ctxKey) return; // shu orada boshqa soʻrov keldi
      }
      tex = this.tex!.t;
    }
    this.ctx = buildContext(b, fr, cs, this.H, tex, doc.site ? doc.site.rings[0].map(fr.toLocal) : null, new Set(adopted), new Set([...(doc.removed ?? []), ...this.hideOsm]), b.terrain?.pads ? (doc.pads ?? []).map(p => p.ring.map(fr.toLocal)) : []);
    this.syncPads();
    this.ctxSat = cs.base === 'sputnik' && !!tex;
    this.scene.add(this.ctx.group);
    this.setSatLayer(null, doc.origin);
    this.syncCtxTrees(); this.liteDirty = true;   // 22.11: yangi atrof daraxtlariga «Sodda» holati keyingi kadrda qoʻllanadi
    if (this.album || this.gsc) this.applyStyle();
    if (this.iso || this.aptView) this.applyIsoCtx();
    this.grid.forEach(g => g.visible = false);
    const T = cs.layers.relief ? b.terrain : null;
    this.ground.position.y = T ? T.min - T.h[((T.n - 1) >> 1) * T.n + ((T.n - 1) >> 1)] - h0 - 1 : -0.3;
    const r = Math.max(300, b.radius);
    Object.assign(this.sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, far: 4000 }); Scene3D.shadowBias(this.sun); this.sun.shadow.mapSize.setScalar(this.shadowSize());
    this.sun.shadow.map?.dispose(); (this.sun.shadow as { map: unknown }).map = null; this.sun.shadow.camera.updateProjectionMatrix();
    this.update(doc);
  }

  get hasContext(): boolean { return !!this.ctx; }
  /** 22.12: yuklangan atrofning belgisi (albom suratlari shu oʻzgarsa yangilanadi); '' — atrof sahnada yoʻq */
  get ctxSig(): string { return this.ctx ? this.ctxKey : ''; }

  private album = false;
  /**
   * «Albom» uslubi (Planimetric kabi taqdimot koʻrinishi): atrof shaffof emas — oq binolar, och yoʻllar va daraxtlar,
   * sunʼiy yoʻldosh tasviri yashiriladi, soyalar qoladi. Loyiha (binolar, zonalar) oʻz rangida.
   * Shaffoflik ishlatilmaydi — yarim shaffof qatlamlar tartibi binolar ustida «arvoh» chiziqlar berardi.
   */
  style: SceneStyle = 'rangli';
  setAlbum(on: boolean): void { this.setStyle(on ? 'albom' : 'rangli'); }
  /** Eski uslub (varaq aksonometriyasi, Joyshunos eksporti): yangi uslub oʻchadi — rasm aynan avvalgidek */
  setStyle(st: SceneStyle): void { this.stopLong(); if (st === this.style && !this.look && !this.shotWin) return; this.look = null; this.shotWin = null; this.style = st; this.album = st !== 'rangli'; this.applyStyle(); if (this.lastDoc) this.update(this.lastDoc); }
  get albumOn(): boolean { return this.album; }
  /**
   * 07.12 (R1, topshiriq claude/topshiriq-renderer-uslublar-07-12.md): sahnaning yangi uslubi (`styles2.ts`) — atrof ham, loyiha ham
   * (binolar, yoʻllar, dahalar, daraxtlar) shu uslub ranglarida. Obyektlar eski asosdan quriladi (`LOOK_BASE`), ranglar — `restyle`.
   * Grafika shabloni tanlangan boʻlsa — shablon ranglari ustun (eski «Qogʻoz» asosida, avvalgidek).
   */
  look: StyleDef | null = null;
  /**
   * Amaldagi yangi uslub. 07.12 (egasi): ikki qatlam — uslub = qogʻoz va material (fon, atrof, bino tonlari, daraxt rangi, soya),
   * grafika shabloni = funksiya ranglari (daha va zona ranglari, daraxt shakllari). Chizma suratida (drawingShot) shablon tanlangan
   * boʻlsa — shablon toʻliq, avvalgidek (varaq rasmi shablonning oʻz ranglarida).
   */
  private get lk(): StyleDef | null { return this.gsc && this.inShot ? null : this.look; }
  get lookId(): SceneStyle2 | null { return this.look?.id ?? null; }
  setLook(id: SceneStyle2): void {
    this.stopLong();
    const L = STYLE2[id] ?? STYLE2.yengil; if (L === this.look) return;
    this.look = L; this.shotWin = null; this.syncBase(); this.applyStyle(); if (this.lastDoc) this.update(this.lastDoc);
  }
  private syncBase(): void { if (!this.look) return; this.style = this.gsc && this.inShot ? 'albom' : LOOK_BASE[this.look.id]; this.album = true; }
  /**
   * Loyiha obyektlari ranglari yangi uslubda. Asl rang materialda saqlanadi (userData.s0c) — qayta chaqirish va uslub almashishi
   * xavfsiz, uslub oʻchsa asl rang qaytadi. Binolar: tom — loyiha toni, devor — tom va yon orasi, chiziq — uslub chizigʻi, qolgan
   * qismlar — loyiha toniga koʻpaytiriladi. Yer sathi — `tone` (qogʻoz rangi; Studiyada — teskari yorqinlik). Maʼnoli ranglar
   * (uchastka, tanlov, kirish, cheklov) oʻzgarmaydi. Fasad uslubida binolar — oʻz material rangida (tegilmaydi).
   */
  private restyle(objs: Iterable<THREE.Object3D>): void {
    const L = this.lk, col = new THREE.Color();
    type M = THREE.Material & { color?: THREE.Color; map?: THREE.Texture | null; vertexColors?: boolean };
    const top = L ? hexN(L.proj.top) : 0, wallC = L ? mixHex(hexN(L.proj.top), hexN(L.proj.side), 0.5) : 0, lineC = L ? hexN(L.proj.line) : 0, selC = L ? hexN(L.sel) : 0;
    const acc = L?.accent ? { top: hexN(L.accent.top), wall: mixHex(hexN(L.accent.top), hexN(L.accent.side), 0.5) } : null;
    const tree = L ? hexN(L.tree) : 0;
    for (const root of objs) {
      const own = root.userData.bOwner as string | undefined, bld = !!own && L?.id !== 'fasad' && !L?.fn, sel = !!own && own === this.selected, dim = !!own && !sel && !!this.bctx?.focus;
      root.traverse(o => {
        if ((o as THREE.Sprite).isSprite) return;
        const mm = (o as THREE.Mesh).material as M | M[] | undefined; if (!mm) return;
        const arr = Array.isArray(mm) ? mm : [mm], line = (o as THREE.LineSegments).isLineSegments || (o as THREE.Line).isLine;
        arr.forEach((m, k) => {
          const u = m.userData as { s0c?: number; s0o?: number; iso?: boolean; winMap?: THREE.Texture };
          if (!m.color || u.iso || (m.vertexColors && !m.userData.soyali) || (m as THREE.ShadowMaterial).isShadowMaterial || (m.map && !u.winMap)) return;
          u.s0c ??= m.color.getHex(); u.s0o ??= m.opacity;
          const c0 = u.s0c;
          if (!L || (L.dark && o.parent?.userData.glab)) { m.color.setHex(c0); m.opacity = u.s0o; return; }   // 22.12: yer ustidagi yozuv rangi rasmning oʻzida — Studiyada qogʻoz rangiga koʻpaytirilsa, qora ustida qora boʻlib qolardi
          if (L.fine) {   // 22.12: Nozik — ranglar jadvaldan, yoritish ikki tusli; `null` — umumiy qoida bilan
            flatten(m); const f = fineColor(o, c0, k, { P: L.fine, own: !!own, sel, mat: this.fineMat && !(arr.length === 2 && k === 0), selBlock: o.userData.block != null && o.userData.block === this.selBlock, selC, line });
            if (f) { if (f.c != null) m.color.setHex(f.c); m.opacity = f.a ?? u.s0o; if (f.hide) o.visible = false; return; }
          }
          let c = c0, op = u.s0o;
          if (o.userData.tree === 'crown') c = tree;
          else if (bld && line) { c = c0 === C.preview || (sel && acc) ? selC : lineC; if (op >= 0.2) op = L.id === 'shtrix' ? 0.95 : 0.85; }   // Aksent: tanlangan bino konturi — tanlov rangida
          else if (bld && arr.length === 2 && !dim) c = k === 0 ? (sel ? (acc ? acc.top : mixHex(top, selC, 0.28)) : c0 === 0xf6f5f2 ? top : toneBld(L, c0)) : (sel && acc ? acc.wall : wallC);   // [tom, devor]; yashil tom — oʻz toni
          else if (bld && sel && acc) c = acc.wall;   // 08.12: Aksent — tanlangan binoning barcha qismlari (seksiya, tom, parapet) koʻk, faqat tom emas
          else if (bld) c = toneBld(L, c0);
          else if (o.userData.block != null && acc && o.userData.block === this.selBlock) { c = acc.top; op = Math.max(op, 0.9); }   // Aksent: tanlangan daha yeri
          else if (o.userData.block != null && L.fn) { c = mixHex(c0, hexN(L.bg), 0.55); op = Math.min(op, 0.6); }   // Funksiya: zonalar och — rang binolarda
          else if (o.userData.block != null && L.zone) { c = this.gsc ? this.zc(o.userData.use as string) ?? c0 : zoneHex(L, o.userData.use as string | undefined, c0); op = Math.max(op, o.userData.block === this.selBlock ? 0.95 : 0.85); }
          else if (L.zone && o.userData.yardOrder != null && o.userData.yardOrder < 4) { c = tone(L, c0); op = o.userData.yardOrder === 2 ? 0.45 : 0.12; }   // Zona: qoplama, maysa va yoʻlaklar orqali daha rangi koʻrinadi
          else if (ASPH_K.test(o.userData.part as string) && o.userData.part !== 'velo') c = mixHex(tone(L, c0, L.site), hexN(L.ctx.line), ROAD_SITE);   // 08.12: loyiha qatnov qismi — atrof yoʻlidan biroz toʻqroq
          else c = tone(L, c0, L.site);   // loyiha hududi — oʻz qogʻozida (Karton: sal oqroq)
          m.color.setHex(c); m.opacity = op;
        });
        // instansiya rangli daraxtlar (shablon shakllari) — uslubning bitta yashili ± 8 %
        const im = o as THREE.InstancedMesh;
        if (L && im.isInstancedMesh && im.instanceColor && o.userData.tree === 'crown') {
          (im.material as M).color?.setHex(0xffffff);
          for (let i = 0; i < im.count; i++) im.setColorAt(i, col.setHex(tree).multiplyScalar(0.92 + ((i * 37) % 17) / 100));
          im.instanceColor.needsUpdate = true;
        }
      });
    }
  }
  private applyStyle(): void {
    if (this.lk?.fine) setFinePal(this.lk.fine);
    this.host.toggleAttribute('data-fine', !!this.lk?.fine); this.ground.receiveShadow = !this.lk?.fine;   // Nozik: soyani bitta qatlam beradi — hudud ichida ham, tashqarisida ham bir xil kuchda
    const L = this.lk, GP = this.gsPal(), S = GP ? { pal: GP.pal, lerp: 0.65, line: GP.line, bg: GP.bg } : L ? STYLE_PAL[L.id === 'shtrix' ? 'minimal' : 'arctic'] : this.style === 'rangli' ? null : STYLE_PAL[this.style];   // yangi uslubda atrof — oq maket asosidan (Fasadda ham «atrof oq»)
    // 07.12 (R1): atrof yangi uslubda — binolar atrof tonida, daraxtlar loyiha daraxtidan bir ton och, qolgani — `tone`
    const ctxC = (name: string, line: boolean, c: number): number => !L ? c : L.fine && name === 'bino qirralari' ? 0x7d7a72 : L.fine && name === 'relyef' ? hexN(L.bg) : line || name === 'bordyurlar' ? hexN(L.ctx.line) : name === 'binolar' ? hexN(L.ctx.top) : name === 'tomlar' ? hexN(L.ctx.side) : name === 'daraxtlar' ? mixHex(hexN(L.tree), hexN(L.bg), 0.35) : name === 'yoʻllar' || name === 'koʻpriklar' ? mixHex(tone(L, c), hexN(L.ctx.line), ROAD_CTX) : tone(L, c);   // 08.12: atrof yoʻli — juda oz toʻqroq, koʻz ilgʻasin
    const W = new THREE.Color(0xffffff), roots: THREE.Object3D[] = [...(this.ctx ? [this.ctx.group] : []), ...this.far];
    type M = THREE.Material & { color?: THREE.Color; map?: THREE.Texture | null };
    for (const root of roots) root.traverse(o => {
      const mm = (o as THREE.Mesh).material as M | M[] | undefined; if (!mm) return;
      for (const m of Array.isArray(mm) ? mm : [mm]) {
        if ((m.userData as { iso?: boolean }).iso) continue;   // izolyatsiya «arvoh» materiali — uslubdan tashqari
        if (o.userData.ownColor) continue;   // 09.12: gorizontallar va maydonchalar — o'z rangida (uslub oqartirmasin)
        const u = m.userData as { s0?: { c?: THREE.Color; map?: THREE.Texture | null } };
        u.s0 ??= { c: m.color?.clone(), map: m.map ?? null };
        const f = u.s0;
        if (o.name === 'relyef') (o as THREE.Mesh).receiveShadow = !L?.fine; else if (!(o as THREE.InstancedMesh).isInstancedMesh) flatCtx(m, !!L?.fine);
        if (o.name === 'bordyurlar') o.visible = !!GP || (!!L && !!this.gsc && !this.ctxSat);   // 11.11: bordyur tasmasi — faqat shablon vektor fonida; 07.12: uslubda ham (rangi uslubdan)
        const sat = !!f.map && !!this.tex && f.map === this.tex.t;   // sunʼiy yoʻldosh tasviri — har uslubda saqlanadi
        if (S && sat) { if (f.c) m.color?.copy(f.c); m.map = f.map; }
        else if (S) {
          const pal = S.pal[o.name], isLine = o instanceof THREE.LineSegments;
          if (m.color && f.c) { if (isLine && S.line != null) m.color.setHex(S.line); else if (pal != null) m.color.setHex(pal); else m.color.copy(f.c).lerp(W, isLine ? 0.55 : S.lerp); }
          if (m.color && L && !(o.userData.ctxTree && (o as THREE.InstancedMesh).instanceColor)) m.color.setHex(ctxC(o.name, isLine, m.color.getHex()));   // shablon daraxtlari — rang instansiyada
          if ('map' in m && f.map) m.map = null;
        } else { if (f.c) m.color?.copy(f.c); if ('map' in m && f.map) m.map = f.map; }
        m.needsUpdate = true;
      }
    });
    // 08.12: niqobli tuman — atrof, uzoq binolar va yer uslub foniga singadi (maydon — syncFog)
    for (const root of [...roots, this.ground]) root.traverse(o => { if ((o as THREE.Sprite).isSprite) return; const mm = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (mm) for (const m of Array.isArray(mm) ? mm : [mm]) withSiteFog(m, this.fogU, o === this.ground || o.name === 'relyef'); });
    this.fogU.sfgC.value.setHex(L ? hexN(L.bg) : 0xffffff); this.fogU.sfgM.value.w = L && this.fogF ? L.fog : 0; this.fogShape(); this.syncBaseVis();
    this.scene.background = new THREE.Color(L ? hexN(L.bg) : this.dark ? DARK.bg : GP ? GP.bg : S ? (this.gsc ? 0xffffff : S.bg) : 0xf4f3f1);   // c74: shablonda atrof oq; 11.11 — shablon fonining yer rangi
    (this.ground.material as THREE.MeshLambertMaterial).color.setHex(this.groundHex());
    for (const g of this.grid) { const gm = (g as THREE.LineSegments).material as THREE.LineBasicMaterial; gm.visible = !L?.fine; gm.color.setHex(L?.dark ? hexN(L.ctx.side) : L ? 0xffffff : this.dark ? DARK.gridTint : 0xffffff); }
    this.lastDoc?.userLayers?.forEach(m => this.paintUl(m)); this.paintApt();
    this.invalidate();
  }
  /** 08.12: tuman maydoni (uchastka halqalari boʻyicha, `fog.ts`) — uchastka oʻzgarganda qayta hisoblanadi */
  private fogU = siteFogUniforms();
  private fogF = false; private fogKey = '';
  private hemi: THREE.HemisphereLight | null = null;
  /** Soyasiz tekis yer yorugʻligi (Lambert: (osmon + quyosh·cos) / π) — yer uslub rangida chiqishi uchun teskarisi */
  private fogGain(): void {
    const d = this.sun.position.clone().sub(this.sun.target.position).normalize(), E = (this.hemi?.intensity ?? 0) + this.sun.intensity * Math.max(0, d.y);
    this.fogU.sfgG.value = E > 0.05 && !this.lk?.dark ? Math.min(2, Math.PI / E) : 1;   // Studiya (qorongʻi) — qoplanmaydi: yorugʻlashtirsa jigarrang halqa chiqardi
  }
  /** 25.12 (egasi): tuman masofasi, m — faqat uniform: maydon, geometriya va soya qayta hisoblanmaydi, bitta kadr chiziladi */
  private fogR: number = FOG_R.def;
  setFogRange(m: number): void { const v = fogRange(m); if (v === this.fogR) return; this.fogR = v; this.fogShape(); this.invalidate(); }
  /** Siljitkichning eng uzoq qiymati (yuklangan atrof chetigacha) */
  fogMax(doc: Project): number {
    const c = doc.context, L = frame(doc.origin).toLocal;
    return fogLimit(doc.site?.rings.map(q => q.map(L)), c.loaded ? c.radius : 0, c.area?.map(L));
  }
  private fogShape(): void {
    const d = this.lastDoc, sat = this.ctx ? this.ctxSat : !!d && sceneBase(d.gstyle, d.context) === 'sputnik';
    this.fogU.sfgK.value.set(Math.min(this.fogR, d ? this.fogMax(d) : FOG_R.max), sat ? 1 : 0);
  }
  private syncFog(doc: Project): void {
    const key = doc.site ? JSON.stringify([doc.origin, doc.site.rings]) : '';
    if (key !== this.fogKey) {
      this.fogKey = key; const fr = frame(doc.origin), F = doc.site ? fogField(doc.site.rings.map(r => r.map(fr.toLocal))) : null;
      this.fogF = !!F;
      if (F) { const t = new THREE.DataTexture(Uint16Array.from(F.data, v => THREE.DataUtils.toHalfFloat(v)), F.n, F.n, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; this.fogU.sfgT.value.dispose(); this.fogU.sfgT.value = t; this.fogU.sfgM.value.set(F.minX, F.minY, F.cell * F.n, 0); }
    }
    // loyiha koʻchalarining uchastkadan tashqari qismi (atrof yoʻli rangida) — atrof bilan birga tumanga
    this.world.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m) && m.userData?.siteOut != null) withSiteFog(m, this.fogU); });
    const L = this.lk; this.fogU.sfgC.value.setHex(L ? hexN(L.bg) : 0xffffff); this.fogU.sfgM.value.w = L && this.fogF ? L.fog : 0; this.fogShape();
  }
  /** 31.10 (egasi: «tungi rejimda sahna foni yorugʻ qolyapti»): sahna foni, yer va toʻr — tungi rejimda qorongʻi; loyiha ranglari oʻzgarmaydi */
  private dark = false;
  setDark(on: boolean): void { if (on === this.dark) return; this.dark = on; this.applyStyle(); }
  private groundHex(): number { const GP = this.gsPal(), L = this.lk; if (L) return tone(L, 0xf7f6f4); return this.dark ? DARK.ground : GP ? GP.bg : this.gsc && this.style !== 'rangli' ? 0xfbfbfa : this.style === 'minimal' || this.style === 'arctic' ? 0xf7f6f4 : C.ground; }

  /** Yorliqlar ekranda doimiy piksel oʻlchamida (ortho kamerada sizeAttenuation ishlamaydi — shu yerda hisoblanadi) */
  private fitSprites(cam: THREE.Camera): void {
    const H = this.host.clientHeight || 1, P = cam as THREE.PerspectiveCamera & THREE.OrthographicCamera;
    const k = P.isOrthographicCamera ? (P.top - P.bottom) / (P.zoom || 1) / H : 2 / (P.projectionMatrix.elements[5] * H);
    if (this.lk?.fine) syncFine(this.renderer, H, 1 / (k * (P.isOrthographicCamera ? 1 : Math.max(1, cam.position.distanceTo(this.ctl.target)))), this.sun);
    const fit = (o: THREE.Object3D) => { const px = o.userData.px as [number, number] | undefined; if (px) { o.scale.set(px[0] * k, px[1] * k, 1); const me = o.userData.minExt as number | undefined; if (me != null) o.visible = me / k >= px[0] * 0.85; } };
    this.world.children.forEach(fit); this.prev.children.forEach(fit); this.issueG.children.forEach(fit); if (this.dragLbl) fit(this.dragLbl); for (const x of this.ul.values()) x.u.labels.forEach(fit);
    this.fitLabels(cam, k);
  }

  /* ---------- varaq ramkasi (MR-Varaqlar-V3): xaritada haqiqiy oʻlchamdagi ramka ---------- */
  private frameG = new THREE.Group();
  /** f: koʻrinadigan chizma maydoni markazi, eni/boʻyi (m), oʻng ustun eni (m), burilish (rad); dim — tashqarini xiralashtirish */
  setSheetFrame(f: { c: XY; w: number; h: number; col: number; rot: number; dim: boolean } | null): void {
    disposeGroup(this.frameG); if (!this.frameG.parent) this.scene.add(this.frameG);
    if (f) {
      const cs = Math.cos(f.rot), sn = Math.sin(f.rot), P = (u: number, v: number): XY => [f.c[0] + u * cs - v * sn, f.c[1] + u * sn + v * cs];
      const rect = (u0: number, v0: number, u1: number, v1: number): XY[] => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
      const hw = f.w / 2, hh = f.h / 2, R = rect(-hw, -hh, hw, hh);
      const z = (p: XY) => this.H(p[0], p[1]) + 1.2;
      const ln = (pts: XY[], col: number, dash = false) => { const g = new THREE.BufferGeometry().setFromPoints([...pts, pts[0]].map(p => new THREE.Vector3(p[0], z(p), -p[1]))); const m = dash ? new THREE.LineDashedMaterial({ color: col, dashSize: Math.max(4, f.w / 60), gapSize: Math.max(3, f.w / 90), depthTest: false, transparent: true }) : new THREE.LineBasicMaterial({ color: col, depthTest: false, transparent: true }); const l = new THREE.Line(g, m); if (dash) l.computeLineDistances(); l.renderOrder = 80; this.frameG.add(l); };
      ln(R, 0x141414); ln(rect(-hw - 0.4, -hh - 0.4, hw + 0.4, hh + 0.4), 0x141414);
      if (f.col > 0) ln(rect(hw, -hh, hw + f.col, hh), 0x6b6965, true);
      if (f.dim) {
        const big = Math.max(f.w, f.h) * 40, sh = new THREE.Shape([new THREE.Vector2(f.c[0] - big, f.c[1] - big), new THREE.Vector2(f.c[0] + big, f.c[1] - big), new THREE.Vector2(f.c[0] + big, f.c[1] + big), new THREE.Vector2(f.c[0] - big, f.c[1] + big)]);
        sh.holes.push(new THREE.Path(R.map(p => new THREE.Vector2(p[0], p[1]))));
        const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, 0.9, 0);
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x141414, transparent: true, opacity: 0.28, depthWrite: false, depthTest: false })); m.renderOrder = 79; this.frameG.add(m);
      }
      // tutqichlar: burchaklar (masshtab) va burish
      const dot = (p: XY, col: number, r: number) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color: col, depthTest: false, transparent: true })); m.rotation.x = -Math.PI / 2; m.position.set(p[0], z(p) + 0.1, -p[1]); m.renderOrder = 81; this.frameG.add(m); };
      const r0 = Math.max(2, f.w / 90);
      R.forEach(p => dot(p, 0xffffff, r0 * 1.25)); R.forEach(p => dot(p, 0x141414, r0 * 0.8));
      const knob = P(0, hh + Math.max(10, f.h * 0.06)); ln([P(0, hh), knob], 0x141414); dot(knob, 0x141414, r0 * 1.1);
    }
    this.invalidate();
  }
  /* ---------- xarita yozuvlari (inventar 4.1, maket «MR-Yozuvlar») ---------- */
  /** «Daha va yer uchastkasi» rejimi: avtomatik yoki eng yuqori daraja */
  labelMode: LabelMode = (() => { try { const v = localStorage.getItem('mr-labels'); return (['auto', 'full', 'codeArea', 'code', 'off'] as const).find(x => x === v) ?? 'auto'; } catch { return 'auto'; } })();
  setLabelMode(m: LabelMode): void { this.labelMode = m; try { localStorage.setItem('mr-labels', m); } catch { /* */ } this.invalidate(); }
  /** atrofdagi koʻcha nomlari (oʻq boʻylab) va binolar raqami (OSM) */
  streetNames = true;
  houseNums = false;
  setStreetNames(on: boolean): void { this.streetNames = on; if (this.lastDoc) this.update(this.lastDoc); }
  setHouseNums(on: boolean): void { this.houseNums = on; if (this.lastDoc) this.update(this.lastDoc); }
  /** yozuvlar holati oʻzgarganda (masshtab, qisqargan yozuvlar) */
  onLabels: ((s: LabelStats) => void) | null = null;
  labelStats: LabelStats = { scale: 0, levels: [], short: 0, hidden: 0 };
  private glabs: GLab[] = [];
  private bundle: ContextBundle | null = null;
  private glabKey = '';

  private rectMemo = new Map<string, ReturnType<typeof freeRect>>();
  private buildLabels(doc: Project, plan: ReturnType<typeof computePlan>, fr: ReturnType<typeof frame>): void {
    this.glabs.forEach(g => Object.values(g.tex).forEach(t => t?.t.dispose())); this.glabs = []; this.glabKey = '';
    const obst = doc.buildings.map(b => b.footprint.map(fr.toLocal));
    const keep = new Set(doc.keep);
    const kept = this.inSite.filter(b => keep.has(b.id)).map(b => b.rings[0]);
    const idx = new Map<number, number>(), hasParcels = new Set(plan.blocks.filter(b => b.parcelId).map(b => b.blockKey));
    const fmtA = (a: number) => a >= 2000 ? `${(a / 1e4).toFixed(2).replace('.', ',')} ga` : `${Math.round(a).toLocaleString('ru-RU')} m²`;
    const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
    plan.blocks.forEach((b, i) => {
      const n = (idx.get(b.blockKey) ?? 0) + 1; idx.set(b.blockKey, n);
      const code = b.parcelId ? `D-${b.blockKey + 1}.${n}` : `D-${b.blockKey + 1}`, use = tr(USE_LABEL[b.use] ?? useDef(b.use).name), ar = tr(fmtA(b.area));
      const halo = hex(tint(this.zc(b.use) ?? C.site, 0.45));
      if (i === this.selBlock) {
        // tanlangan: oq kartochka — toʻliq + UMN, qavat
        let gfa = 0, fl = 0;
        // 05.11: UMN (66-band) — faqat turar joy binolari va ularning stilobati; noturar daha — «Zichlik (brutto)» (normativ UMN emas)
        const resB = useDef(b.use).res > 0;
        doc.buildings.forEach(q => { const r = q.footprint.map(fr.toLocal), c = centroid(r); if (b.rings.some(rr => pointInRing(c, rr))) { if (!resB || useDef(q.use).res > 0 || q.gen?.kind === 'stilobat') gfa += area(r) * q.floors; fl = Math.max(fl, (q.z0 ?? 0) + q.floors); } });
        const sp = labelCard([code, tr(useDef(b.use).name), ar, ...(gfa ? [`${resB ? tr('UMN') : tr('Zichlik (brutto)')} ${(gfa / b.area).toFixed(2).replace('.', ',')} · ${fl} ${tr('qavat')}`] : [])]), c = interiorPoint(b.rings);
        sp.position.set(c[0], this.H(c[0], c[1]) + 0.6, -c[1]); sp.userData.layer = 2; this.world.add(sp);
      }
      // 27.10 yengillik: faqat kvartal qutisiga tegadigan toʻsiqlar; natija kesh (shakl va toʻsiqlar oʻzgarmasa)
      const bb = bbox(b.rings[0]), near = [...obst, ...kept].filter(r => { const q = bbox(r); return q[0] < bb[2] && q[2] > bb[0] && q[1] < bb[3] && q[3] > bb[1]; });
      const rk = `${b.rings.map(r => r.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(';')).join('/')}|${near.map(r => r.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(';')).join('#')}`;
      let rect = this.rectMemo.get(rk);
      if (rect === undefined) { rect = freeRect(b.rings, near); this.rectMemo.set(rk, rect); if (this.rectMemo.size > 800) this.rectMemo.delete(this.rectMemo.keys().next().value!); }
      this.addGlab({ kind: 'block', block: i, daha: b.blockKey, rect, lines: this.lk?.fine ? { 1: [code], 2: [`${code}\t${ar}`], 3: [`${code}\t${b.use === 'turar' ? '' : use}\t${ar}`] } : { 1: [code], 2: [code, ar], 3: [code, use, ar] }, halo, hidden: i === this.selBlock });
    });
    // daha kodi: uchastkalarining hech biri koʻrinmaganda — eng katta uchastka joyida
    for (const key of hasParcels) {
      const bl = plan.blocks.map((b, i) => ({ b, i })).filter(x => x.b.blockKey === key).sort((a, c) => c.b.area - a.b.area)[0];
      const g = this.glabs.find(q => q.kind === 'block' && q.block === bl.i);
      this.addGlab({ kind: 'daha', block: -1, daha: key, rect: g?.rect ?? null, lines: { 1: [`D-${key + 1}`] }, halo: g?.halo ?? '#ffffff', hidden: false });
    }
    // atrofdagi koʻcha nomlari va uy raqamlari (OSM)
    const B = this.bundle;
    if (B && this.streetNames) {
      const seen = new Set<string>(), removed = new Set([...doc.streets.filter(x => x.osm != null).map(x => x.osm!), ...(doc.removedRoads ?? [])]);
      for (const r of B.osm.roads) {
        if (!r.name || removed.has(r.id)) continue;
        const pts = r.pts.map(fr.toLocal); let best = -1, L = 0;
        for (let k = 1; k < pts.length; k++) { const l = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); if (l > L) { L = l; best = k; } }
        if (best < 0 || L < 30) continue;
        const a = pts[best - 1], c = pts[best], m: XY = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], key = `${r.name}|${Math.round(m[0] / 120)}|${Math.round(m[1] / 120)}`;
        if (seen.has(key) || Math.hypot(m[0], m[1]) > B.radius) continue; seen.add(key);
        this.addGlab({ kind: 'street', block: -1, daha: null, rect: { c: m, w: L * 0.9, h: Math.max(6, r.w), ang: mainAngle([a, c]) }, lines: { 1: [r.name] }, halo: '#ffffff', hidden: false });
      }
    }
    if (B && this.houseNums) {
      const rm = new Set(doc.removed ?? []);
      for (const q of B.osm.buildings) {
        if (!q.num || rm.has(q.id)) continue;
        const r = q.rings[0].map(fr.toLocal), c = centroid(r), rise = houseRoofRise({ rings: q.rings.map(rr => rr.map(fr.toLocal)), h: q.h, kind: (q as { kind?: string }).kind });
        if (Math.hypot(c[0], c[1]) > B.radius) continue;
        this.addGlab({ kind: 'num', block: -1, daha: null, rect: { c, w: minExtent(r) * 0.9, h: minExtent(r) * 0.9, ang: 0 }, lines: { 1: [q.num] }, halo: '#ffffff', hidden: false, z: q.h + rise + 0.4 });
      }
    }
  }

  private addGlab(o: Omit<GLab, 'g' | 'mesh' | 'tex' | 'level'> & { z?: number }): void {
    if (!o.rect) { this.glabs.push({ ...o, g: null, mesh: null, tex: {}, level: 0 }); return; }
    const g = new THREE.Group(), mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }));
    mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 30; mesh.visible = false; g.add(mesh);
    if (this.lk?.fine && o.kind === 'street') withSiteFog(nearer(mesh.material, 10), this.fogU);   // Nozik: koʻcha nomi daraxt ustida oʻqiladi, uzoqda atrof bilan birga tumanga singadi
    const c = o.rect.c; g.position.set(c[0], (o.z ?? 0) + this.H(c[0], c[1]) + 0.45, -c[1]); g.rotation.y = o.rect.ang;
    g.userData.layer = o.kind === 'street' || o.kind === 'num' ? 0 : 2; g.userData.glab = o.kind;
    this.world.add(g);
    this.glabs.push({ ...o, g, mesh, tex: {}, level: 0 });
  }

  private glabTex(gl: GLab, lv: 1 | 2 | 3): { t: THREE.Texture; w: number; h: number } | null {
    const lines = gl.lines[lv]; if (!lines) return null;
    if (gl.tex[lv]) return gl.tex[lv]!;
    const small = gl.kind === 'street' || gl.kind === 'num';
    if (this.lk?.fine && gl.kind !== 'num') return gl.tex[lv] = small ? fineStreet(lines[0], this.lk.bg) : fineLabel(lines[0], this.lk.fine);   // 22.12: Nozik — bitta qator, bitta shrift
    const font = (i: number) => small ? '500 22px Archivo, system-ui, sans-serif' : i === 0 ? '700 24px "IBM Plex Mono", ui-monospace, monospace' : i === lines.length - 1 && lines.length > 1 ? '500 22px "IBM Plex Mono", ui-monospace, monospace' : '500 22px Archivo, system-ui, sans-serif';
    const lh = (i: number) => (!small && i === 0 ? 24 : 22), gap = 0.35 * 22, pad = 6;
    const c = document.createElement('canvas'), x = c.getContext('2d')!;
    let w = 0; lines.forEach((t, i) => { x.font = font(i); w = Math.max(w, x.measureText(t).width); });
    c.width = Math.ceil(w) + pad * 2; c.height = Math.ceil(lines.reduce((s2, _t, i) => s2 + lh(i), 0) + gap * (lines.length - 1)) + pad * 2;
    x.textAlign = 'center'; x.textBaseline = 'top'; x.lineJoin = 'round'; x.lineWidth = 6; const lk = this.lk, dk = lk?.dark; x.strokeStyle = dk ? lk!.bg : lk && !lk.fn && !lk.zone ? lk.site ?? lk.bg : gl.halo; x.fillStyle = dk ? this.lk!.proj.top : qora(gl.halo) ? '#f2f1ee' : '#1d1d1b';   // 07.12 (R1): Studiyada — och yozuv, fon rangidagi halo; 22.12: tungi mavzuda zona rangi qorayadi — yozuv ham ochiladi; zona rangi yoʻq uslubda hoshiya — qogʻoz rangida (sariq nur boʻlmaydi)
    let y = pad; lines.forEach((t, i) => { x.font = font(i); x.strokeText(t, c.width / 2, y); x.fillText(t, c.width / 2, y); y += lh(i) + gap; });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    gl.tex[lv] = { t, w: c.width / 2, h: c.height / 2 }; return gl.tex[lv]!;
  }

  /** Har kadrda: masshtab (m/px) boʻyicha daraja tanlash, oʻlchamni moslash; qavat raqamlari faqat ≥ 1:2000 da */
  private fitLabels(cam: THREE.Camera, k: number): void {
    const persp = !(cam as THREE.OrthographicCamera).isOrthographicCamera, cp = cam.position, v = new THREE.Vector3();
    const scale = screenScale(persp ? k * cp.distanceTo(this.ctl.target) : k);
    this.world.children.forEach(o => { if (o.userData.floorLbl) o.visible = scale <= 2000; });
    const max = this.blockLabels ? modeMax(this.labelMode) : 0;
    const levels: number[] = [];
    const kk = (g: THREE.Object3D) => persp ? k * cp.distanceTo(g.getWorldPosition(v)) : k;
    const reja = !persp && cam.getWorldDirection(new THREE.Vector3()).y < -0.995;   // 22.12: rejada daraxt shoxlari yozuvni yopmaydi; aksonometriyada chuqurlik saqlanadi
    const place = (gl: GLab, lv: 0 | 1 | 2 | 3, kx: number) => {
      gl.level = lv; if (!gl.mesh) return;
      if (!lv || this.labelsOff) { gl.mesh.visible = false; return; }
      const T = this.glabTex(gl, lv as 1 | 2 | 3)!, m = gl.mesh.material as THREE.MeshBasicMaterial;
      if (m.map !== T.t) { m.map = T.t; m.needsUpdate = true; }
      if (m.depthTest === reja) { m.depthTest = !reja; m.needsUpdate = true; }
      gl.mesh.scale.set(T.w * kx, T.h * kx, 1); gl.mesh.visible = true;
      if (this.lk?.fine && gl.g && gl.kind !== 'street') {   // Nozik: yozuv har koʻrinishda tik oʻqiladi; daha yozuvi daraxt ustida turadi, bino toʻssa — butunlay yashirinadi (yarmi emas)
        gl.mesh.quaternion.copy(gl.g.quaternion).invert().multiply(cam.quaternion);
        if (gl.kind !== 'num') { const p = gl.g.position; m.depthTest = false; gl.mesh.renderOrder = 40; if (persp) v.copy(cp).sub(p); else cam.getWorldDirection(v).negate(); if (hiddenBy([p.x, -p.z, p.y], v, this.bctx?.P3 ?? [])) gl.mesh.visible = false; }
      }
    };
    for (const gl of this.glabs) {
      if (gl.kind !== 'block') continue;
      let lv: 0 | 1 | 2 | 3 = 0;
      if (gl.g && gl.rect && !gl.hidden) {
        const kx = kk(gl.g);
        for (let L = max; L >= 1; L--) { const T = this.glabTex(gl, L as 1 | 2 | 3); if (T && T.w * kx <= gl.rect.w && T.h * kx <= gl.rect.h) { lv = L as 1 | 2 | 3; break; } }
        // qoʻlda tanlangan daraja sigʻmasa ham — eng kami kod (avtomatikda yashiriladi)
        place(gl, lv, kx);
      } else place(gl, 0, 1);
      levels[gl.block] = gl.hidden ? 3 : lv;
    }
    for (const gl of this.glabs) {
      if (gl.kind === 'block' || !gl.g || !gl.rect) continue;
      const kx = kk(gl.g);
      if (gl.kind === 'daha') { const any = this.glabs.some(q => q.kind === 'block' && q.daha === gl.daha && q.level > 0); const T = this.glabTex(gl, 1)!; place(gl, max && !any && T.w * kx <= gl.rect.w && T.h * kx <= gl.rect.h ? 1 : 0, kx); continue; }
      const T = this.glabTex(gl, 1)!, lim = gl.kind === 'street' ? 5000 : 1500;
      place(gl, scale <= lim && T.w * kx <= gl.rect.w && T.h * kx <= gl.rect.h * (gl.kind === 'street' ? 3 : 1) ? 1 : 0, kx);
    }
    const short = levels.filter(l => l < 3).length, hidden = levels.filter(l => l === 0).length, key = `${Math.round(scale / 100)}|${levels.join(',')}`;
    if (key !== this.glabKey) { this.glabKey = key; this.labelStats = { scale, levels, short, hidden }; this.onLabels?.(this.labelStats); }
  }

  /* ---------- yozuv va belgilar ---------- */
  /** kvartal va parsel yozuvlari (nomi, funksiyasi, maydoni) */
  blockLabels = true;
  setBlockLabels(on: boolean): void { this.blockLabels = on; if (this.lastDoc) this.update(this.lastDoc); }
  /** binolar ustida qavatlar soni */
  floorLabels = false;
  /** Avtoturargoh «P» / «V» harf belgilari (pandus, shamollatish shaxtasi, yer osti parkovka) */
  entryMarks = (() => { try { return localStorage.getItem('mr.entryMarks') !== '0'; } catch { return true; } })();
  /** 08.12: P/V belgilari faqat reja koʻrinishida va shu qadamda (editor: «Hajmlar») */
  /** 09.12: maydoncha (relyef tahriri) yer ishlari rangi va chegarasi — faqat 10-qadamda (tahrir paytida); boshqa qadamlarda yer odatiy */
  padsOn = true;
  /** yer ishlari rangi (qazish/to'kish); vertikal reja xaritasi yoqilganda — faqat chegara */
  padsFill = true;
  setPadsOn(on: boolean, fill = on): void { if (this.padsOn === on && this.padsFill === fill) return; this.padsOn = on; this.padsFill = fill; this.syncPads(); }
  private syncPads(): void { this.ctx?.group.children.forEach(o => { if (o.name === 'maydoncha') o.visible = this.padsOn && this.padsFill; else if (o.name === 'maydoncha chegarasi') o.visible = this.padsOn; }); this.invalidate(); }
  pvStep = false;
  pvVisible(): boolean { return this.mode === 'plan' && this.pvStep; }
  setPvStep(on: boolean): void { if (this.pvStep === on) return; this.pvStep = on; this.syncPv(); }
  private syncPv(): void { const v = this.pvVisible(); this.world.traverse(o => { if (o.userData.pvMark) o.visible = v; if (o.userData.ugPlan) o.visible = v; }); this.invalidate(); }
  /** 08.12 (egasi): yer osti / stilobat avtoturargohining tipik sathi — joylar (ochiq razmetka), boʻlaklar, rampa (strelka bilan), zina-lift
   *  tugunlari, ustunlar va nogironlar joylari (tugunlar yonida). Faqat 5-qadam «Hajmlar» reja koʻrinishida va «Avtoturargoh belgilari» yoqilganda
   *  (12.12; boshqa qadamlarda va 3D da — uzuq kontur, #931 tamoyili), binolar ustidan. */
  private ugPlanMarks(gr: Project['garages'][number], ring: XY[], col: number, fr: ReturnType<typeof frame>, blds: XY[][] = []): void {
    const loc = (rs?: [number, number][][]) => (rs ?? []).map(q => q.map(fr.toLocal));
    const S = loc(gr.stalls), A = loc(gr.aisles), R = loc(gr.ramps), C = loc(gr.cores), K = loc(gr.cols);
    const z = Math.min(...ring.map(p => this.H(p[0], p[1]))) + 0.6, vis = this.pvVisible();   // 12.12 (egasi: «nega master rejada yer osti parkingi koʻrinib qolyapti?»): faqat 5-qadam «Hajmlar» rejasida
    const flat = (qs: XY[][]) => { const a: number[] = []; for (const q of qs) for (let i = 1; i + 1 < q.length; i++) a.push(q[0][0], z, -q[0][1], q[i][0], z, -q[i][1], q[i + 1][0], z, -q[i + 1][1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); return g; };
    const add = (o: THREE.Object3D, ro: number) => { o.renderOrder = ro; o.userData.ugPlan = true; o.userData.garage = gr.id; o.visible = vis; this.world.add(o); };
    const mat = (c: number, op: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    const acc = accStalls(S, [...C.map(centroid), ...R.map(centroid)], gr.spaces).map(i => S[i]);
    for (const [qs, c, op, ro] of [[A, col, 0.10, 44], [acc, 0x3d7cc9, 0.55, 44.2], [R, 0xd9a441, 0.6, 44.3], [C, 0x3f4349, 0.75, 44.4], [K, 0x3f4349, 0.85, 44.4]] as const) if (qs.length) add(new THREE.Mesh(flat(qs as XY[][]), mat(c, op)), ro);
    const lp: number[] = [], zf = () => z;
    for (const [a, b] of markLines(S, A)) lp.push(a[0], z, -a[1], b[0], z, -b[1]);
    for (const q of R) { for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; lp.push(a[0], z, -a[1], b[0], z, -b[1]); } aisleArrows(q, lp, zf); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.8, depthTest: false })), 44.5);
    // sinov (08.12): razmetka binolarni yopib qoʻymasin — garaj ustidagi binolar konturi razmetka ustidan, ustunlar bino ostida koʻrinadi
    const inPoly = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
    const bp: number[] = [], zb = z + 0.05;
    for (const q of blds) if (q.some(p => inPoly(p, ring)) || ring.some(p => inPoly(p, q))) for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; bp.push(a[0], zb, -a[1], b[0], zb, -b[1]); }
    if (bp.length) { const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); add(new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ color: 0x1f2328, transparent: true, opacity: 0.95, depthTest: false })), 44.6); }
  }
  setEntryMarks(on: boolean): void { this.entryMarks = on; try { localStorage.setItem('mr.entryMarks', on ? '1' : '0'); } catch { /* */ } if (this.lastDoc) this.update(this.lastDoc); }
  setFloorLabels(on: boolean): void { this.floorLabels = on; if (this.lastDoc) this.update(this.lastDoc); }
  /** Quyosh holati (balandlik, azimut — shimoldan soat yoʻnalishida, °): yorugʻlik va soyalar */
  /** oxirgi quyosh azimuti (gradus) — avtomat rakurslar (dron quyosh tomondan) */
  sunAz = 225;
  setSun(alt: number, az: number): void {
    this.sunAz = az;
    const a = alt * Math.PI / 180, z = az * Math.PI / 180, up = Math.max(0.02, Math.sin(a));
    const dir = new THREE.Vector3(Math.sin(z) * Math.cos(a), up, -Math.cos(z) * Math.cos(a)).normalize();
    this.sun.position.copy(dir.multiplyScalar(1500));
    this.sun.intensity = alt > 0 ? 0.6 + 1.2 * Math.min(1, Math.sin(a) * 1.6) : 0.15;
    this.sun.target.updateMatrixWorld();   // L9: target sahnada emas — matritsa aniq yangilansin
    this.invalidate();
  }

  private insol: THREE.Mesh | null = null;
  /** Insolyatsiya xaritasi: har nuqta — katakcha, soat boʻyicha rang; null — olib tashlash */
  setInsolation(pts: XY[] | null, hours?: Float32Array, cell = 3): void {
    this.setGroundMap(pts, hours ? Array.from(hours, insolColor) : undefined, cell);
  }

  /** Yer sathidagi rangli xarita (insolyatsiya, shamol): har nuqta — katakcha */
  setGroundMap(pts: XY[] | null, colors?: number[], cell = 3): void {
    if (this.insol) { this.scene.remove(this.insol); this.insol.geometry.dispose(); (this.insol.material as THREE.Material).dispose(); this.insol = null; }
    if (pts && colors) {
      const pos: number[] = [], col: number[] = [], c = new THREE.Color(), h2 = cell / 2 * 0.96;
      pts.forEach((p, i) => {
        c.setHex(colors[i]); const y = this.H(p[0], p[1]) + 0.6;
        const q = [[p[0] - h2, p[1] - h2], [p[0] + h2, p[1] - h2], [p[0] + h2, p[1] + h2], [p[0] - h2, p[1] - h2], [p[0] + h2, p[1] + h2], [p[0] - h2, p[1] + h2]];
        for (const v of q) { pos.push(v[0], y, -v[1]); col.push(c.r, c.g, c.b); }
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      this.insol = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
      this.insol.renderOrder = 7; this.scene.add(this.insol);
    }
    this.invalidate();
  }

  private netObj: THREE.Object3D[] = [];
  /** Piyoda tarmogʻi xaritasi (rangli qirralar) va nuqtalar (manbalar, seksiyalar); null — olib tashlash */
  setNetMap(segs: { a: XY; b: XY; color: number }[] | null, dots: { p: XY; color: number; size?: number }[] = [], hw = 1.75): void {
    this.netObj.forEach(o => { this.scene.remove(o); (o as THREE.Mesh).geometry.dispose(); ((o as THREE.Mesh).material as THREE.Material).dispose(); }); this.netObj = [];
    if (segs?.length) {
      // qalin tasma (3,5 m) — yoʻl rangidan ajralib tursin
      const pos: number[] = [], col: number[] = [], c = new THREE.Color();
      for (const s of segs) {
        const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], l = Math.hypot(dx, dy); if (l < 0.01) continue;
        const nx = -dy / l * hw, ny = dx / l * hw; c.setHex(s.color);
        const v = [[s.a[0] + nx, s.a[1] + ny], [s.a[0] - nx, s.a[1] - ny], [s.b[0] - nx, s.b[1] - ny], [s.a[0] + nx, s.a[1] + ny], [s.b[0] - nx, s.b[1] - ny], [s.b[0] + nx, s.b[1] + ny]];
        const ya = this.H(s.a[0], s.a[1]) + 2.5, yb = this.H(s.b[0], s.b[1]) + 2.5;   // 02.11: hovli maysasi va maydonchalar ustida (rejada ham), binolar ortida
        v.forEach((p, i) => { pos.push(p[0], [0, 1, 3].includes(i) ? ya : yb, -p[1]); col.push(c.r, c.g, c.b); });
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      // 02.11 (egasi): tahlil yerda yotadi va binolar ortida yashirinadi — chuqurlik tekshiruvi bilan, yer bilan «titramasin» — polygonOffset
      const l = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); l.renderOrder = 12; this.scene.add(l); this.netObj.push(l);
    }
    for (const size of [...new Set(dots.map(d => d.size ?? 9))]) {
      const ds = dots.filter(d => (d.size ?? 9) === size), c = new THREE.Color(), col: number[] = [];
      const g = new THREE.BufferGeometry().setFromPoints(ds.map(d => new THREE.Vector3(d.p[0], this.H(d.p[0], d.p[1]) + 2, -d.p[1])));
      ds.forEach(d => { c.setHex(d.color); col.push(c.r, c.g, c.b); }); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const pt = new THREE.Points(g, new THREE.PointsMaterial({ vertexColors: true, size, sizeAttenuation: false })); pt.renderOrder = 13; this.scene.add(pt); this.netObj.push(pt);
    }
    this.invalidate();
  }

  /** GLB va OBJ uchun «Nozik»ning kameraga qaragan chiziq va daraxt tojlari oʻrniga «Yengil» geometriyasi. */
  private solid<T>(fn: () => T): T {
    const L = this.look; if (!L?.fine) return fn();
    const set = (l: StyleDef) => { this.look = l; this.syncBase(); this.applyStyle(); if (this.lastDoc) this.update(this.lastDoc); };
    set(STYLE2.yengil); try { return fn(); } finally { set(L); }
  }
  /** GLB: loyiha qatlami (binolar, uchastka, koʻchalar); withCtx — atrofdagi kontekst ham. Y — yuqori, metr */
  async exportGLB(withCtx = false): Promise<Blob> {
    this.forceFull = true; this.applyLite();
    try { return await this.exportGLB0(withCtx); } finally { this.forceFull = false; this.applyLite(); }
  }
  private async exportGLB0(withCtx: boolean): Promise<Blob> {
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const root = new THREE.Group(); root.name = 'Archemistry';
    this.solid(() => {
      this.applyLite(); const proj = this.world.clone(true); proj.name = 'loyiha'; root.add(proj);
      if (withCtx && this.ctx) { const c = this.ctx.group.clone(true); c.name = 'atrof'; root.add(c); }
    });
    glbSafe(root);
    const buf = await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: true }) as ArrayBuffer;
    return new Blob([buf], { type: 'model/gltf-binary' });
  }

  /** OBJ (Wavefront): faqat sirtlar (chiziqlar va yorliqlarsiz); Y — yuqori, metr */
  async exportOBJ(withCtx = false): Promise<string> {
    // 10.12 (egasi: «OBJ 0 bayt»): GLB kabi — «Sodda» rejimda yashirilgan daraxt tanalari ham chiqsin
    this.forceFull = true; this.applyLite();
    try { return await this.exportOBJ0(withCtx); } finally { this.forceFull = false; this.applyLite(); }
  }
  /** Sahnada eksport qilinadigan (koʻrinadigan) sirt bormi — boʻsh loyihada 0 baytli fayl yuklanmasin */
  get hasModel(): boolean { let ok = false; this.world.traverse(o => { if (!ok && (o as THREE.Mesh).isMesh && o.visible) ok = true; }); return ok; }
  private async exportOBJ0(withCtx: boolean): Promise<string> {
    const { OBJExporter } = await import('three/addons/exporters/OBJExporter.js');
    const root = new THREE.Group(); root.name = 'Archemistry';
    // 11.12 (egasi: «boshqa dasturlarda ochilarmikin»): har sirt — oʻz nomi bilan (bino_…, daraxt…), InstancedMesh (daraxt, mashina) — nusxalarga yoyiladi,
    // yashirin ota-guruh ichidagilari chiqmaydi (GLB onlyVisible kabi)
    const shown = (o: THREE.Object3D, top: THREE.Object3D): boolean => { for (let x: THREE.Object3D | null = o; x && x !== top.parent; x = x.parent) if (!x.visible) return false; return true; };
    const label = (o: THREE.Object3D, name: string): string => { for (let x: THREE.Object3D | null = o; x; x = x.parent) { if (x.userData?.bid) return `bino_${x.userData.bid}`; if (x.name) return x.name.replace(/\s+/g, '_'); } return name; };
    const add = (src: THREE.Object3D, name: string) => { const g = new THREE.Group(); g.name = name; src.updateMatrixWorld(true); const im4 = new THREE.Matrix4(); src.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || !shown(m, src)) return;
      const im = m as unknown as THREE.InstancedMesh, nm = label(m, name);
      if (im.isInstancedMesh) { for (let k = 0; k < im.count; k++) { im.getMatrixAt(k, im4); const c = new THREE.Mesh(m.geometry, m.material); c.name = `${nm}_${k + 1}`; im4.premultiply(m.matrixWorld).decompose(c.position, c.quaternion, c.scale); g.add(c); } return; }
      const c = new THREE.Mesh(m.geometry, m.material); c.name = nm; m.matrixWorld.decompose(c.position, c.quaternion, c.scale); g.add(c); }); root.add(g); };
    this.solid(() => { this.applyLite(); add(this.world, 'loyiha'); if (withCtx && this.ctx) add(this.ctx.group, 'atrof'); });
    root.updateMatrixWorld(true);   // OBJExporter matrixWorld ni oladi — yangilanmasa siljigan sirtlar (masalan, yer) joyidan chiqadi
    return new OBJExporter().parse(root);
  }

  private marks: THREE.Mesh | null = null;
  private overlapG: THREE.Group | null = null;
  /** Koʻcha koridoriga tushgan bino boʻlaklari — qizil shaffof koʻpburchaklar yer sathida (30.10) */
  /** 08.12 (T2): hisob workeridan kelgan tom ustqurmalari — faqat ustqurmasi oʻzgargan binolar qayta quriladi */
  private rbLast = new Map<string, { fp: unknown; fl: number; boxes: RoofBox[]; sig: string }>();
  setRoofBoxes(doc: Project, list: RoofBox[]): void {
    const by = new Map<string, RoofBox[]>(); for (const x of list) (by.get(x.bid) ?? by.set(x.bid, []).get(x.bid)!).push(x);
    const sigOf = rbSig;
    const B = this.bctx, changed = new Set<string>(), next = new Map<string, { fp: unknown; fl: number; boxes: RoofBox[]; sig: string }>();
    for (const b of doc.buildings) {
      const bx = by.get(b.id) ?? [], sig = sigOf(bx); next.set(b.id, { fp: b.footprint, fl: b.floors, boxes: bx, sig });
      if (!B || B.doc.buildings !== doc.buildings) continue;
      const drawn = B.RB.get(b.id) ?? [];
      if (sigOf(drawn) !== sig) { changed.add(b.id); if (bx.length) B.RB.set(b.id, bx); else B.RB.delete(b.id); }
    }
    this.rbLast = next;
    if (changed.size) this.rebuildBuildings(changed);
    if (B && changed.size && this.lk?.fine && !this.aptView) this.fineNums(doc, B);   // tomdagi raqam yangi ustqurma ostida qolmasin
  }
  setStreetOverlap(polys: { ring: XY[]; top: number }[] | null): void {
    if (this.overlapG) { this.scene.remove(this.overlapG); this.overlapG.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); (m.material as THREE.Material)?.dispose?.(); }); this.overlapG = null; }
    if (polys?.length) {
      const g = new THREE.Group(); g.renderOrder = 9;
      for (const { ring: q, top } of polys) {
        if (q.length < 3) continue;
        const sh = new THREE.Shape(q.map(p => new THREE.Vector2(p[0], p[1])));   /* rotateX(−90°): y → −z, sahnada z = −p[1] */
        const geo = new THREE.ShapeGeometry(sh); geo.rotateX(-Math.PI / 2);
        const z = Math.max(...q.map(p => this.H(p[0], p[1]))) + top + 0.35;   // bino tomi ustida — rejada ham koʻrinsin
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xd9534f, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
        m.position.y = z; g.add(m);
        const pts = [...q, q[0]].map(p => new THREE.Vector3(p[0], z + 0.02, -p[1]));
        g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xc0392b })));
      }
      this.overlapG = g; this.scene.add(g);
    }
    this.invalidate();
  }
  /** Fasaddagi rangli belgilar (deraza insolyatsiyasi): har biri — fasad tekisligidagi toʻrtburchak; null — olib tashlash */
  setFacadeMarks(list: { a: XY; b: XY; y0: number; y1: number; color: number }[] | null): void {
    if (this.marks) { this.scene.remove(this.marks); this.marks.geometry.dispose(); (this.marks.material as THREE.Material).dispose(); this.marks = null; }
    if (list?.length) {
      const pos: number[] = [], col: number[] = [], c = new THREE.Color();
      for (const q of list ?? []) {
        const dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], l = Math.hypot(dx, dy) || 1, n = [dy / l * 0.12, -dx / l * 0.12], k = 0.14;
        const a = [q.a[0] + dx * k + n[0], q.a[1] + dy * k + n[1]], b = [q.b[0] - dx * k + n[0], q.b[1] - dy * k + n[1]];
        c.setHex(q.color);
        const v = [[a, q.y0], [b, q.y0], [b, q.y1], [a, q.y0], [b, q.y1], [a, q.y1]] as [number[], number][];
        for (const [p, y] of v) { pos.push(p[0], y, -p[1]); col.push(c.r, c.g, c.b); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      this.marks = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      this.marks.renderOrder = 8; this.scene.add(this.marks);
    }
    this.invalidate();
  }

  /** 11-band: kvartiralar alohida hajm — devorlari va usti kvartira rangida; yadro (koridor, zina, lift) kulrang.
   *  Har bino — alohida toʻr (userData.bid — bosib tanlanadi); qavatlar orasida 0,24 m tirqish, kvartiralar orasida devor qalinligi.
   *  `kesim` — tom ichidagi hajm: prizma oʻrniga tom yuzasi bilan kesilgan shakli chiziladi */
  private aptG = new THREE.Group();
  setAptVols(list: { bid: string; ring: XY[]; y0: number; y1: number; color: number; kesim?: Kesim }[] | null): void {
    disposeGroup(this.aptG); if (!this.aptG.parent) this.scene.add(this.aptG);
    if (list?.length) {
      const by = new Map<string, typeof list>(); for (const v of list) { const a = by.get(v.bid); if (a) a.push(v); else by.set(v.bid, [v]); }
      const lp: number[] = [], c = new THREE.Color();
      for (const [bid, vs] of by) {
        const pos: number[] = [], col: number[] = [];
        const put = (x: number, y: number, z: number) => { pos.push(x, y, -z); col.push(c.r, c.g, c.b); };
        const cap = (r: XY[], y: number, color: number) => {
          let tris: number[][] = []; try { tris = THREE.ShapeUtils.triangulateShape(r.map(p => new THREE.Vector2(p[0], p[1])), []); } catch { return; }
          c.setHex(color); for (const t of tris) for (const i of t) put(r[i][0], y, r[i][1]);
        };
        for (const v of vs) {
          const r = v.ring, K = v.kesim;
          c.setHex(v.color).multiplyScalar(0.9);
          if (K) {
            for (let i = 0; i < K.devor.length; i += 3) put(K.devor[i], K.devor[i + 2], K.devor[i + 1]);
            c.setHex(v.color); for (let i = 0; i < K.ust.length; i += 3) put(K.ust[i], K.ust[i + 2], K.ust[i + 1]);
            for (let i = 0; i < K.chet.length; i += 3) lp.push(K.chet[i], K.chet[i + 2] + 0.01, -K.chet[i + 1]);
            continue;
          }
          for (let i = 0; i < r.length; i++) {
            const a = r[i], b = r[(i + 1) % r.length];
            put(a[0], v.y0, a[1]); put(b[0], v.y0, b[1]); put(b[0], v.y1, b[1]); put(a[0], v.y0, a[1]); put(b[0], v.y1, b[1]); put(a[0], v.y1, a[1]);
            lp.push(a[0], v.y1 + 0.01, -a[1], b[0], v.y1 + 0.01, -b[1]);
          }
          cap(r, v.y1, v.color);
        }
        if (!pos.length) continue;
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
        m.userData.bid = bid; m.userData.aptVol = true; m.renderOrder = 9; m.castShadow = m.receiveShadow = true; this.aptG.add(m);
      }
      if (lp.length) {
        const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
        const ls = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x3a3631, transparent: true, opacity: 0.35 })); ls.renderOrder = 9.5; this.aptG.add(ls);
      }
    }
    this.aptList = list; this.paintApt(); this.invalidate();
  }
  private aptList: Parameters<typeof fineAptInk>[0] | null = null;
  /** Kvartira hajmlari va «terisi» joriy uslubda: Nozikda och ohang va siyoh qirra, boshqasida asl rang va WebGL chizigʻi */
  private paintApt(): void {
    const F = this.lk?.fine ?? null; for (const o of this.aptBoxes ? [...this.aptG.children, this.aptBoxes] : this.aptG.children) fineApt(o, !!F);
    const old = this.aptG.children.find(o => o.userData.fineInk) as THREE.Mesh | undefined; if (!!old !== !!F) {
      if (old) { this.aptG.remove(old); old.geometry.dispose(); (old.material as THREE.Material).dispose(); }
      const m = F && this.aptList?.length ? fineAptInk(this.aptList, F) : null; if (m) this.aptG.add(m);
    }
    for (const o of this.aptG.children) if ((o as THREE.LineSegments).isLineSegments) o.visible = !F;
  }
  /** Bosib tanlash uchun: loyiha binolari va kvartira hajmlari */
  private pickables(): THREE.Object3D[] { return [...this.world.children, ...this.aptG.children].filter(o => o.userData.bid); }

  /** Kvartiralar «terisi»: har kvartira moduli — fasaddan 0,12 m tashqarida, ichkariga depth m, qavat balandligida (rangi — turi yoki insolyatsiya) */
  private aptBoxes: THREE.Mesh | null = null;
  setAptBoxes(list: { a: XY; b: XY; y0: number; y1: number; color: number; depth: number }[] | null, caps: { ring: XY[]; y: number; color: number }[] = []): void {
    if (this.aptBoxes) { this.scene.remove(this.aptBoxes); this.aptBoxes.geometry.dispose(); (this.aptBoxes.material as THREE.Material).dispose(); this.aptBoxes = null; }
    if (list?.length || caps.length) {
      const pos: number[] = [], col: number[] = [], c = new THREE.Color();
      const quad = (p: number[][], y: number[]) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(p[i][0], y[i], -p[i][1]); col.push(c.r, c.g, c.b); } };
      for (const q of list ?? []) {
        const dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l;   // tashqi normal
        const o = 0.12, k = 0.02;
        const a0 = [q.a[0] + dx * k + nx * o, q.a[1] + dy * k + ny * o], b0 = [q.b[0] - dx * k + nx * o, q.b[1] - dy * k + ny * o];
        const a1 = [a0[0] - nx * (o + q.depth), a0[1] - ny * (o + q.depth)], b1 = [b0[0] - nx * (o + q.depth), b0[1] - ny * (o + q.depth)];
        c.setHex(q.color);
        quad([a0, b0, b0, a0], [q.y0, q.y0, q.y1, q.y1]);            // old yuz
        quad([a0, a0, a1, a1], [q.y0, q.y1, q.y1, q.y0]);            // yon
        quad([b0, b1, b1, b0], [q.y0, q.y0, q.y1, q.y1]);
        quad([a0, b0, b1, a1], [q.y1, q.y1, q.y1, q.y1]);            // tepa
      }
      // kvartira poli (qavat kesimida zonalar koʻrinadi)
      for (const cp of caps) {
        let tris: number[][] = []; try { tris = THREE.ShapeUtils.triangulateShape(cp.ring.map(p => new THREE.Vector2(p[0], p[1])), []); } catch { continue; }
        c.setHex(cp.color);
        for (const t of tris) for (const i of t) { const p = cp.ring[i]; pos.push(p[0], cp.y, -p[1]); col.push(c.r, c.g, c.b); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      this.aptBoxes = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); this.aptBoxes.renderOrder = 9; this.aptBoxes.castShadow = false; this.scene.add(this.aptBoxes);
    }
    this.paintApt(); this.invalidate();
  }

  /** Soya va insolyatsiya hisobi uchun binolar prizmalari (loyiha + saqlanadigan va atrofdagi kontekst) */
  prisms(doc: Project, extra: { rings: XY[][]; h: number }[]): { ring: XY[]; top: number }[] {
    const fr = frame(doc.origin), out: { ring: XY[]; top: number }[] = [];
    const base = (r: XY[]) => Math.min(...r.map(p => this.H(p[0], p[1])));
    doc.buildings.forEach(b => { const r = b.footprint.map(fr.toLocal); out.push({ ring: r, top: base(r) + bLevels(doc.settings, b).top }); });
    const keep = new Set(doc.keep);
    (this.ctx?.inSite ?? []).filter(b => keep.has(b.id)).forEach(b => out.push({ ring: b.rings[0], top: base(b.rings[0]) + b.h }));
    extra.forEach(b => out.push({ ring: b.rings[0], top: base(b.rings[0]) + b.h }));
    return out;
  }

  private far: THREE.Object3D[] = [];
  /** Gorizontgacha binolar (oddiy oq hajmlar, tomsiz, soyasiz); null — olib tashlash */
  setFar(list: { rings: LngLat[][]; h: number }[] | null, doc: Project): void {
    this.far.forEach(o => { this.scene.remove(o); const m = o as THREE.Mesh; m.geometry.dispose(); (m.material as THREE.Material).dispose(); });
    this.far = [];
    if (list?.length) {
      const fr = frame(doc.origin), y0 = this.ground.position.y + 0.2;
      const objs = buildingMeshes(list.map((b, i) => ({ id: i, rings: b.rings.map(r => r.map(fr.toLocal)), h: b.h, kind: 'far' })), () => y0,
        new THREE.MeshLambertMaterial({ color: 0xf6f4ef }), new THREE.MeshLambertMaterial({ color: 0xf6f4ef }), new THREE.LineBasicMaterial({ color: 0xbdb8ae, transparent: true, opacity: 0.25 }));
      objs.forEach(o => { o.renderOrder = 10; this.scene.add(o); this.far.push(o); });
    }
    if (this.album) this.applyStyle();
    this.invalidate();
  }
  /* ---------- foydalanuvchi qatlamlari (import qilingan) ---------- */
  private ul = new Map<string, { key: string; data: ULFeature[]; u: UL3D }>();
  /** Hujjatdagi qatlam tavsiflari + obyektlar (yuklanganlari): kerak boʻlsa qayta quriladi, aks holda faqat koʻrinish */
  setUserLayers(doc: Project, data: Map<string, ULFeature[]>): void {
    const metas = doc.userLayers ?? [], live = new Set<string>();
    const fr = frame(doc.origin), base = `${doc.origin.join(',')}|${this.ctxKey}|${doc.settings.floorHeight}`;
    for (const m of metas) {
      const d = data.get(m.id); if (!d) continue;
      live.add(m.id);
      const key = `${base}|${geomKey(m)}`, cur = this.ul.get(m.id);
      if (!cur || cur.key !== key || cur.data !== d) {
        if (cur) { this.scene.remove(cur.u.group); cur.u.dispose(); }
        const u = buildUserLayer(m, d, fr, this.H, doc.settings.floorHeight, t => labelSprite(t));
        this.scene.add(u.group); this.ul.set(m.id, { key, data: d, u });
      }
      applyVisibility(this.ul.get(m.id)!.u, m);
      this.paintUl(m);
    }
    for (const [id, x] of this.ul) if (!live.has(id)) { this.scene.remove(x.u.group); x.u.dispose(); this.ul.delete(id); }
    // qatlamlar tartibi: hujjatdagi tartib (keyingisi — ustida)
    metas.forEach((m, i) => { const x = this.ul.get(m.id); if (x) x.u.group.renderOrder = i; });
    this.invalidate();
  }
  /** Bitta qatlam rangi joriy uslubda (geometriya qayta qurilmaydi): «Nozik» va «Studiya»da qogʻozga suyultirilgan */
  private paintUl(m: UserLayerMeta): void {
    const x = this.ul.get(m.id); if (x) paintUserLayer(x.u, m, x.data, this.ulSel?.layer === m.id ? this.ulSel.fids : null, ulPaper(this.lk));
  }
  /** Tanlangan qatlam obyektlari (bitta qatlamdan): sahnada koʻk bilan belgilanadi */
  private ulSel: { layer: string; fids: Set<number> } | null = null;
  setUserSelection(layer: string | null, fids: number[] = []): void {
    this.ulSel = layer && fids.length ? { layer, fids: new Set(fids) } : null;
    if (this.lastDoc) { const d = new Map<string, ULFeature[]>(); for (const [id, x] of this.ul) d.set(id, x.data); this.setUserLayers(this.lastDoc, d); }
  }
  private ulPickables(): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const x of this.ul) if (x[1].u.group.visible) for (const m of x[1].u.pickable) if (m.visible) out.push(m);
    return out;
  }
  /** Ekran nuqtasidagi foydalanuvchi qatlami obyekti: qatlam id va obyekt indeksi */
  pickUserFeature(clientX: number, clientY: number): { layer: string; fid: number } | null {
    const ms = this.ulPickables(); if (!ms.length) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.rcam());
    const hit = this.ray.intersectObjects(ms, false)[0]; if (!hit || !hit.face) return null;
    const fid = (hit.object as THREE.Mesh).geometry.getAttribute('fid') as THREE.BufferAttribute | undefined; if (!fid) return null;
    const id = fid.getX(hit.face.a); if (id < 0) return null;
    const layer = hit.object.parent?.name.replace(/^ul:/, ''); if (!layer) return null;
    return { layer, fid: id };
  }
  /** Ekran toʻrtburchagiga markazi tushgan foydalanuvchi qatlami obyektlari (koʻrinib turgan qatlamlardan) */
  pickUserInRect(x0: number, y0: number, x1: number, y1: number): { layer: string; fids: number[] }[] {
    const out: { layer: string; fids: number[] }[] = [], [ax, bx] = [Math.min(x0, x1), Math.max(x0, x1)], [ay, by] = [Math.min(y0, y1), Math.max(y0, y1)];
    const cam = this.rcam(), r = this.renderer.domElement.getBoundingClientRect(), v = new THREE.Vector3();
    for (const [id, x] of this.ul) {
      if (!x.u.group.visible) continue;
      const doc = this.lastDoc, m = doc?.userLayers?.find(q => q.id === id), off = new Set((m?.cats ?? []).filter(c => !c.on).map(c => c.v));
      const C = x.u.centers, fids: number[] = [];
      for (let i = 0; i < C.length / 2; i++) {
        const cx = C[2 * i], cy = C[2 * i + 1]; if (Number.isNaN(cx)) continue;
        if (off.size && m?.catField) { const cv = String(x.data[i].p[m.catField] ?? ''); if (off.has(cv)) continue; }
        v.set(cx, this.H(cx, cy), -cy).project(cam);
        const sx = (v.x + 1) / 2 * r.width + r.left, sy = (1 - v.y) / 2 * r.height + r.top;
        if (sx >= ax && sx <= bx && sy >= ay && sy <= by) fids.push(i);
      }
      if (fids.length) out.push({ layer: id, fids });
    }
    return out;
  }
  /** Qatlam obyektining markazi (mahalliy metr) — sahnada koʻrsatish uchun */
  userFeatureCenter(layer: string, fid: number): XY | null { const x = this.ul.get(layer); if (!x) return null; const c = x.u.centers; return Number.isNaN(c[2 * fid]) ? null : [c[2 * fid], c[2 * fid + 1]]; }
  /** Qatlam hududini koʻrsatish (bbox: gʻarb, janub, sharq, shimol) */
  frameBBox(origin: LngLat, bb: [number, number, number, number]): void {
    const fr = frame(origin), a = fr.toLocal([bb[0], bb[1]]), b = fr.toLocal([bb[2], bb[3]]);
    this.frameAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.max(b[0] - a[0], b[1] - a[1]) * 1.1);
  }

  /** uchastka ichidagi mavjud (OSM) binolar */
  get inSite(): { id: number; rings: XY[][]; h: number }[] { return this.ctx?.inSite ?? []; }
  /** atrofdagi (OSM) yoʻllar, mahalliy metrda — loyiha koʻchasi ular bilan chorrahada kesiladi */
  get atrofYollari(): ContextScene['roads'] { return this.ctx?.roads ?? []; }

  /**
   * 04.11 (egasi: «chizmaga oʻtganingda barcha stillarda oʻziga tegishli grafikada koʻrsatsin»): chizma (Grafika, Chizmadon, hisobot)
   * rasmi sahnaning ish holatiga bogʻliq emas — izolyatsiya, tanlangan bino, kesim, ajratish, kvartira ranglari, insolyatsiya va
   * shamol xaritasi, xato belgilari, tutqichlar va xarita qatlami vaqtincha oʻchiriladi; uslub (oq maket, funksiya, fasad…) — chizmaniki.
   * fn tugagach sahna avvalgi holatiga qaytadi.
   */
  private labelsOff = false;
  /** drawingShot ichida: varaq rasmi — daraxtlar shablonning oʻz (yorqin) ranglarida */
  private inShot = false;
  drawingShot<T>(fn: () => T, o: { labels?: boolean; /** 18.12 (albom akso): false — yer qatlamlari (shahar bosh rejasi, kadastr) rasmga tushmaydi */ land?: boolean } = {}): T {
    this.stopLong(); const end = this.shotBegin(o);
    try { return fn(); } finally { end(); }
  }
  /** drawingShot — qismlarga boʻlingan (generator) surat uchun; faqat startLong ichida */
  *drawingShotG(fn: () => Generator<void, void>, o: { labels?: boolean; land?: boolean } = {}): Generator<void, void> {
    const end = this.shotBegin(o, false);
    try { yield* fn(); } finally { end(); }
  }
  /** ish holatini yashirish; qaytgan funksiya — hammasini avvalgidek tiklaydi */
  private shotBegin(o: { labels?: boolean; land?: boolean }, build = true): () => void {
    const d = this.lastDoc;
    const saved = { iso: this.iso, apt: this.aptView, sel: this.selected, selB: this.selBlock, clip: this.renderer.clippingPlanes };
    const opt: (THREE.Object3D | null | undefined)[] = [this.insol, this.aptBoxes, this.marks, this.overlapG, this.snapMark, this.satLayer?.mesh, this.baseMap?.mesh, this.live?.obj];
    // 04.11 (egasi: «daha yozuvi bazida halaqit qilmoqda — kerak boʻlganda yoqsa boʻladigan»): labels: false — daha, kvartal, koʻcha va uy raqami yozuvlari chizmaga tushmaydi
    const lab: THREE.Object3D[] = o.labels === false ? this.glabs.map(g => g.g).filter((g): g is THREE.Group => !!g) : [];
    const land: THREE.Object3D[] = o.land === false ? (d?.userLayers ?? []).filter(m => m.kind === 'yer').map(m => this.ul.get(m.id)?.u.group).filter((g): g is THREE.Group => !!g) : [];
    const hide: THREE.Object3D[] = [this.lenta, this.issueG, this.markG, this.aptG, this.frameG, ...this.grid, ...this.handles, ...lab, ...land, ...opt.filter((x): x is THREE.Object3D => !!x)];
    const vis = hide.map(o => o.visible);
    this.iso = null; this.isoLocal = null; this.aptView = null; this.selected = null; this.selBlock = null; this.renderer.clippingPlanes = [];   // tanlangan daha kartochkasi (D-1 · UMN) ham
    hide.forEach(o => { o.visible = false; });
    // c74: chizma (varaq, albom) doim oq — tungi rejimda ham rasm yorugʻ fonda olinadi
    const dk = this.dark; if (dk) { this.dark = false; this.applyStyle(); }
    // 07.12 (R1): Studiya (tungi) uslubida ham chizma yorugʻ — vaqtincha Yengil
    const lk0 = this.look; if (lk0?.dark) { this.look = STYLE2.yengil; this.syncBase(); this.applyStyle(); }
    this.inShot = true; if (this.look && this.gsc) { this.syncBase(); this.applyStyle(); this.syncCtxTrees(); } this.applyIsoCtx(); if (d && build) this.update(d);
    this.labelsOff = o.labels === false;   // update yozuvlarni qayta quradi — joylashtirishda (fitSprites) yashiriladi
    return () => {
      this.iso = saved.iso; this.aptView = saved.apt; this.selected = saved.sel; this.selBlock = saved.selB; this.renderer.clippingPlanes = saved.clip;
      hide.forEach((o, i) => { o.visible = vis[i]; }); this.labelsOff = false;
      if (dk) { this.dark = true; this.applyStyle(); }
      if (lk0?.dark) { this.look = lk0; this.syncBase(); this.applyStyle(); }
      this.inShot = false; if (this.look && this.gsc) { this.syncBase(); this.applyStyle(); this.syncCtxTrees(); } this.applyIsoCtx(); if (d) this.update(d); this.invalidate();
    };
  }

  /* ---------- c77: varaq aksonometriyasi muharriri (core/axoedit, scene/axoapply) ---------- */
  /** Faqat drawingShot ichida (varaq rasmi): qatlamlar, ranglar, material, tom yozuvlari — snapshot vaqtida qoʻllanib, darhol qaytariladi */
  private axoApply: AxoApply | null = null;
  setAxoApply(a: AxoApply | null): void { this.axoApply = a; }
  private get axoScene(): AxoScene { return { world: this.world, ctx: this.ctx?.group ?? null, far: this.far, ground: this.ground, scene: this.scene }; }
  /** Sahnada maʼlumoti bor qatlamlar (varaq panelida faqat shular) */
  axoLayers(): AxoLayerId[] { return presentLayers(this.axoScene); }
  /** Loyiha binolari: oyoq izi (mahalliy), asos va tom balandligi (tom yozuvlari va rasmda tanlash uchun) */
  private bldTops(): { id: string; r: XY[]; base: number; top: number; c: XY; rise: number }[] {
    const d = this.lastDoc; if (!d) return [];
    const fr = frame(d.origin);
    return d.buildings.filter(b => b.floors > 0).map(b => {
      const r = b.footprint.map(fr.toLocal), g0 = Math.min(...r.map(p => this.H(p[0], p[1]))), LV = bLevels(d.settings, b), gr = this.bctx?.GR.get(b.id);
      const rise = gr ? gr.h : b.roof === 'ikki' || b.roof === 'tort' || b.roof === 'bir' ? Math.max(0, ...(roofParts(r, b.roof) ?? []).map(q => q.h)) : 0;
      return { id: b.id, r, base: g0 + LV.z0, top: g0 + LV.top, c: centroid(r), rise };
    });
  }
  /**
   * Oxirgi rasm kadrida binolar (0..1 — rasm eniga va boʻyiga nisbatan): tom va asos halqalari, kameragacha masofa.
   * drawingShot ichida, snapshot bilan bir xil kamera va nisbatda chaqiriladi.
   */
  axoPicks(ratio = 0): AxoPick[] {
    const cam = this.rcam(), W = this.host.clientWidth || 1, H = this.host.clientHeight || 1, R = ratio ? this.frameRect(ratio) : { x: 0, y: 0, w: W, h: H };
    cam.updateMatrixWorld(); const v = new THREE.Vector3(), r4 = (n: number) => Math.round(n * 1e4) / 1e4;
    const pr = (x: number, y: number, z: number): [number, number] => { v.set(x, z, -y).project(cam); return [r4(((v.x + 1) / 2 * W - R.x) / R.w), r4(((1 - v.y) / 2 * H - R.y) / R.h)]; };
    return this.bldTops().map(b => {
      const top = b.r.flatMap(p => pr(p[0], p[1], b.top + b.rise)), bot = b.r.flatMap(p => pr(p[0], p[1], b.base));
      return { id: b.id, top, bot, d: Math.round(cam.position.distanceTo(new THREE.Vector3(b.c[0], b.top, -b.c[1])) * 10) / 10 };
    });
  }

  /**
   * 16.12 (egasi, «Avtomat rakurslar»): sahnadan 6 kanon kamera (scene/rakurslar.ts) va har birining kadri (16:9 PNG).
   * Kamera, koʻrinish turi va obyektiv avvalgi holatiga qaytariladi. Loyiha yoʻq — boʻsh.
   */
  /** podyezd nuqtalari (mahalliy XY, oxirgi chizishdan) — «Kirish detali» kadri shularga qaraydi */
  private podyezdlar: XY[] = [];
  /** 16.12: koʻrinib turgan daraxt tojlari (mahalliy XY, radius m) — rakurs kamerasi ularni old planga qoʻymasin */
  private daraxtTojlari(): RkTree[] {
    const out: RkTree[] = [], m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    const roots: THREE.Object3D[] = [this.world, ...(this.ctx ? [this.ctx.group] : [])];
    for (const R of roots) R.traverseVisible(o => {
      const im = o as THREE.InstancedMesh; if (!im.isInstancedMesh || o.userData.tree !== 'crown' && o.name !== 'daraxtlar' && o.name !== 'shablon daraxtlari') return;
      if (!im.geometry.boundingSphere) im.geometry.computeBoundingSphere();
      const r0 = im.geometry.boundingSphere?.radius ?? 1;
      im.updateWorldMatrix(true, false);
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m); m.premultiply(im.matrixWorld); m.decompose(p, q, sc);
        if (sc.x < 1e-3) continue;
        out.push({ p: [p.x, -p.z], r: Math.min(8, Math.max(1, r0 * Math.max(sc.x, sc.z))) });
      }
    });
    return out;
  }

  /** Renderga har bir qadamdan «Fasad va tom» materiallarini beramiz. Butun toʻplam uchun uslub bir marta almashadi. */
  private withRenderMaterials<T>(fn: () => T): T {
    this.stopLong();   // albom surati tugasin, soʻng muharrir holatini saqlaymiz
    const prev = { look: this.look, style: this.style, album: this.album, liteOff: this.liteOff, selected: this.selected,
      selBlock: this.selBlock, paint: this.paint, shotWin: this.shotWin, aptView: this.aptView };
    const overlays = [this.aptG, this.aptBoxes, this.insol, this.hoverG].filter(o => o?.visible);
    try {
      this.selected = null; this.selBlock = null; this.paint = null; this.shotWin = null; this.aptView = null;
      for (const o of overlays) o!.visible = false;
      this.liteOff = true; this.look = STYLE2.fasad; this.syncBase();
      if (prev.aptView) this.applyIsoCtx();
      this.applyStyle();
      if (this.lastDoc) this.update(this.lastDoc);
      return fn();
    } finally {
      Object.assign(this, prev);
      for (const o of overlays) o!.visible = true;
      // Atrofning asl materiallariga muharrir rangini qaytarib, keyin ularni xonadon koʻrinishida yashiramiz.
      this.applyStyle();
      if (prev.aptView) this.applyIsoCtx();
      if (this.lastDoc) this.update(this.lastDoc);
    }
  }

  rakursKadrlari(ratio = 16 / 9, qosh = false): { cam: RkCam; img: string }[] { return this.withRenderMaterials(() => this.rakursKadrlari0(ratio, qosh)); }
  private rakursKadrlari0(ratio: number, qosh: boolean): { cam: RkCam; img: string }[] {
    const d = this.lastDoc; if (!d) return [];
    const fr = frame(d.origin), fl = new Map(d.buildings.map(b => [b.id, b]));
    const tops = this.bldTops(), bld = tops.map(t => { const b = fl.get(t.id)!; return { id: t.id, r: t.r, top: t.top + t.rise, c: t.c, grp: b.gen?.grp ?? '', floors: b.floors }; });
    const streets = d.streets.map(st => ({ id: st.id, a: st.axis.map(fr.toLocal), w: profileWidth(profileById(st.profile)) }));
    const cams = rakurslar(bld, streets, this.sunAz, this.daraxtTojlari()); if (!cams.length) return [];
    if (qosh) cams.push(...rakurslarQosh(bld, streets, this.sunAz, this.podyezdlar));   // qoʻshimcha kadrlar (oqshom, xonadan, kirish, tun, kesim-perspektiva, akso)
    const prev = this.getCamera(), sec0 = this.section, gv = this.grid.map(g => g.visible), out: { cam: RkCam; img: string }[] = [];
    // 200 km li yer tekisligi past kamerada chuqurlik aniqligini yoʻqotadi: koʻcha qoplamasi (yerdan 6–14 sm) uning ostida qolib ketadi.
    // Kadr olish paytida tekislik 40 km gacha kichrayadi (ufq oʻzgarmaydi), soʻng qaytadi.
    const gs = this.ground.scale.clone(); this.ground.scale.set(0.2, 0.2, 1);
    // 16.12 (saytda sinov: kesim belgilari «A, B, 1, 2», qavat raqamlari kadrga tushib, renderga oʻtardi): yorliqlar (sprite) kadr paytida yashiriladi
    try {
      for (const c of cams) {
        const gy = (x: number, y: number) => this.H(x, y);   // relyef: koʻz balandligi yerdan
        if (c.axo) {   // akso: faqat binolar qamroviga (uchastka va atrof chiziqlari kadrni kichraytirmasin)
          this.twoPoint = false; this.setView('axo');
          const xs = tops.flatMap(t => t.r.map(p => p[0])), ys = tops.flatMap(t => t.r.map(p => p[1]));
          this.frameAt((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, Math.max(60, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 0.95);
        }
        else this.setCamera({ mode: 'persp', pos: [c.pos[0], c.pos[1] + (c.pos[1] < 30 ? gy(c.pos[0], c.pos[2]) : 0), -c.pos[2]], target: [c.tgt[0], c.tgt[1] + (c.tgt[1] < 30 ? gy(c.tgt[0], c.tgt[2]) : 0), -c.tgt[2]], zoom: 1, lens: c.lens, twoPoint: c.two });
        this.setSection(c.cut ? { kind: 'v', a: c.cut.a, b: c.cut.b } : sec0);
        const fg = c.fg ? (c.fg.kind === 'xona' ? this.xonaOldPlan(c.fg) : this.balkonOldPlan(c.fg)) : c.cut ? this.kesimYuza(c.cut, tops, bld.map(b => b.floors)) : null; if (fg) this.scene.add(fg);
        if (c.axo) this.grid.forEach(g => g.visible = false);
        try { const k = this.renderKadr0(ratio, c.id === 'kirish'); out.push({ cam: { ...c, hint: hintBilan(c.hint, d, k.bor) }, img: k.img }); }
        finally { if (fg) { this.scene.remove(fg); fg.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); }); } }
      }
    } finally { this.ground.scale.copy(gs); this.setSection(sec0); this.setCamera(prev); this.grid.forEach(g => g.visible = gv.shift() ?? g.visible); }
    return out;
  }

  /**
   * 16.12 (egasi: balkon fasadga yopishgan, chiqishi 1–2 m, panjara 1,1 m — masshtab toʻgʻri boʻlsin): balkon kadrining old plani
   * haqiqiy oʻlchamda — plita, panjara (ustunchalar 12 sm qadamda, tutqich 1,1 m), dumaloq stol 0,75 m, ikki stul va oʻtirgan odam hajmi (bosh 1,25 m).
   * Faqat shu kadr uchun sahnaga qoʻyiladi; Nano Banana 3 oʻlchamni oʻylab topmaydi, tayyor hajmni «jonlantiradi».
   * Guruh oʻqlari: x — fasad boʻylab, y — balkon polidan yuqoriga, z — fasaddan tashqariga.
   */
  private balkonOldPlan(f: NonNullable<RkCam['fg']>): THREE.Group {
    const G = new THREE.Group(); G.position.set(f.at[0], this.H(f.at[0], f.at[1]) + f.y, -f.at[1]); G.rotation.y = Math.atan2(f.n[0], -f.n[1]);
    const mat = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    const box = (sx: number, sy: number, sz: number, x: number, y: number, z: number, c: number, to: THREE.Object3D = G) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
    const cyl = (r: number, hh: number, x: number, y: number, z: number, c: number) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hh, 24), mat(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; G.add(m); };
    const z1 = f.z0 + f.d, hw = f.w / 2, RAIL = 0x3b3e42, WOOD = 0xa5754a;
    box(f.w, 0.2, z1, 0, -0.1, z1 / 2, 0xcfcac2);                                   // plita (fasaddan panjaragacha)
    box(f.w, 0.05, 0.07, 0, 1.075, z1 - 0.035, WOOD); box(f.w, 0.04, 0.04, 0, 0.08, z1 - 0.035, RAIL);   // old tutqich va pastki belbogʻ
    for (const sx of [-1, 1]) { box(0.07, 0.05, f.d, sx * (hw - 0.035), 1.075, f.z0 + f.d / 2, WOOD); box(0.04, 0.04, f.d, sx * (hw - 0.035), 0.08, f.z0 + f.d / 2, RAIL); }
    for (let x = -hw + 0.035; x <= hw - 0.03; x += 0.12) box(0.016, 0.97, 0.016, x, 0.565, z1 - 0.035, RAIL);
    for (const sx of [-1, 1]) for (let z = f.z0 + 0.06; z < z1 - 0.06; z += 0.12) box(0.016, 0.97, 0.016, sx * (hw - 0.035), 0.565, z, RAIL);
    // stol: oʻrtadan oʻngroqda, panjara yonida (guruh x oʻqi kadrda chapga qaraydi)
    const tx = -0.45, tz = z1 - 0.45; cyl(0.3, 0.03, tx, 0.735, tz, 0xe9e6df); cyl(0.025, 0.72, tx, 0.36, tz, RAIL); cyl(0.2, 0.02, tx, 0.01, tz, RAIL);
    // stul: oʻrindiq 0,45 m, suyanchiq 0,85 m; dir — stul qaragan tomon (x boʻylab)
    const stul = (x: number, z: number, dir: 1 | -1) => { box(0.42, 0.04, 0.42, x, 0.45, z, RAIL); box(0.04, 0.42, 0.42, x - dir * 0.2, 0.66, z, RAIL); for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.03, 0.43, 0.03, x + a * 0.18, 0.215, z + b * 0.18, RAIL); };
    const px = 0.78, pz = z1 - 0.62, MAN = 0x8d9096;   // odam kadrning chap tomonida, stolga qarab oʻtiradi
    stul(px, pz, -1); stul(-1.28, z1 - 0.55, 1);
    // oʻtirgan odam hajmi (1,75 m li kattalar: oʻtirganda bosh tepasi ≈ 1,31 m)
    const odam: THREE.Mesh[] = [box(0.24, 0.56, 0.4, px + 0.04, 0.76, pz, MAN), box(0.44, 0.15, 0.36, px - 0.2, 0.55, pz, MAN), box(0.13, 0.47, 0.32, px - 0.38, 0.235, pz, MAN)];
    { const hd = new THREE.Mesh(new THREE.SphereGeometry(0.105, 20, 14), mat(MAN)); hd.position.set(px + 0.02, 1.2, pz); hd.castShadow = true; G.add(hd); odam.push(hd); }
    for (const o of odam) o.userData.faqatRender = true;
    return G;
  }

  /**
   * 16.12 (qoʻshimcha kadr «Xonadan, deraza orqali»): xona old plani haqiqiy oʻlchamda — pol, shift 2,8 m, yon devorlar, deraza devori
   * (oʻyiq 3,4 × 2,5 m, tokcha 5 sm) va mebel hajmlari (chapda divan, jurnal stoli, gilam, oʻngda kreslo). Oʻqlar balkon bilan bir xil:
   * x — fasad boʻylab, y — poldan, z — fasaddan tashqariga; kamera z = 0,3 da (orqa devor), deraza devori z = z0 + d da.
   */
  private xonaOldPlan(f: NonNullable<RkCam['fg']>): THREE.Group {
    const G = new THREE.Group(); G.position.set(f.at[0], this.H(f.at[0], f.at[1]) + f.y, -f.at[1]); G.rotation.y = Math.atan2(f.n[0], -f.n[1]);
    const mat = (c: number) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
    const box = (sx: number, sy: number, sz: number, x: number, y: number, z: number, c: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; G.add(m); return m; };
    const W = f.w, hw = W / 2, Hh = 2.8, z1 = f.z0 + f.d, WALL = 0xf1efea, FLOOR = 0xc9b79c, GREY = 0x9a9ea3;
    const ow = 3.4, oh = 2.5, sill = 0.05;
    box(W + 0.4, 0.2, f.d, 0, -0.1, f.z0 + f.d / 2, FLOOR);                        // pol
    box(W + 0.4, 0.2, f.d, 0, Hh + 0.1, f.z0 + f.d / 2, WALL);                     // shift
    for (const sx of [-1, 1]) box(0.2, Hh, f.d, sx * (hw + 0.1), Hh / 2, f.z0 + f.d / 2, WALL);   // yon devorlar
    // deraza devori (qalinligi 0,3 m): ikki yon ustun, tepa (peremichka), past tokcha
    const pw = (W - ow) / 2;
    for (const sx of [-1, 1]) box(pw + 0.2, Hh, 0.3, sx * (ow / 2 + (pw + 0.2) / 2), Hh / 2, z1 + 0.15, WALL);
    box(ow, Hh - oh - sill, 0.3, 0, oh + sill + (Hh - oh - sill) / 2, z1 + 0.15, WALL); box(ow, sill, 0.3, 0, sill / 2, z1 + 0.15, WALL);
    box(ow, 0.05, 0.06, 0, oh + sill - 0.025, z1 + 0.15, 0x3b3e42); box(0.05, oh, 0.06, 0, sill + oh / 2, z1 + 0.15, 0x3b3e42);   // rom
    // mebel hajmlari (kulrang — NB3 haqiqiy mebelga aylantiradi): x>0 kadrda chapda
    box(0.9, 0.42, 2.2, hw - 0.5, 0.21, z1 - 2.2, GREY); box(0.2, 0.42, 2.2, hw - 0.1, 0.63, z1 - 2.2, GREY);   // divan (oʻrindiq + suyanchiq)
    box(2.0, 0.015, 1.4, 0.3, 0.008, z1 - 2.1, 0xb9b2a6);                          // gilam
    box(1.0, 0.4, 0.55, 0.3, 0.2, z1 - 2.1, 0x7d7f82);                             // jurnal stoli
    box(0.8, 0.42, 0.8, -hw + 0.7, 0.21, z1 - 1.2, GREY); box(0.8, 0.4, 0.15, -hw + 0.7, 0.62, z1 - 1.55, GREY);   // kreslo
    return G;
  }

  /**
   * 16.12 (qoʻshimcha kadr «Kesim-perspektiva»): renderer kesimi binoni ichi boʻsh qobiq qilib qoldiradi — kesim yuzasi alohida chiziladi:
   * har kesilgan binoda qavat plitalari (0,3 m, toʻq), ikki chetki devor, 4,5 m ichkarida och rangli orqa devor (xonalar chuqurligi)
   * va yer ostida toʻq «yer» tasmasi. Oʻqlar: x — kesim chizigʻi boʻylab (a dan), −z — qoladigan (chap) tomon.
   */
  private kesimYuza(cut: NonNullable<RkCam['cut']>, tops: { r: XY[]; base: number; top: number }[], floors: number[]): THREE.Group {
    const a = cut.a, L = Math.hypot(cut.b[0] - a[0], cut.b[1] - a[1]) || 1, u: XY = [(cut.b[0] - a[0]) / L, (cut.b[1] - a[1]) / L];
    const G = new THREE.Group(); G.position.set(a[0], 0, -a[1]); G.rotation.y = Math.atan2(u[1], u[0]);
    const mat = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    const box = (sx: number, sy: number, sz: number, x: number, y: number, z: number, c: number, o?: (x: number) => number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; G.add(m); if (!o) return;
      const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - (p.getZ(i) + z) * o(p.getX(i) + x)); m.geometry.computeVertexNormals();
    };
    const POCHE = 0x45474b, BACK = 0xebe6dc, DEP = 4.5, e = 0.03, ich = this.taq ? 0.23 : 0.2;   // 22.12 («Mijozga taqdimot»): u yerda chetki devor fasaddan 3 sm ichkarida — yon fasad derazalari koʻrinadi
    const iv = kesimOraliq(a, cut.b, tops);
    for (const { i, s0, s1, o0, o1 } of iv) {
      const og = this.taq ? (x: number) => o0 + (o1 - o0) * Math.max(0, Math.min(1, (x - s0) / (s1 - s0))) : undefined;   // bino qiya kesilsa, kesim yuzasi fasad boʻylab ketadi
      const t = tops[i], F = Math.max(1, floors[i] || 1), fh = (t.top - t.base) / F, Lx = s1 - s0, cx = (s0 + s1) / 2, Hh = t.top - t.base;
      box(Lx - 2 * (ich - 0.2), Hh, 0.2, cx, t.base + Hh / 2, -DEP - e, BACK, og);
      for (let k = 0; k <= F; k++) box(Lx - 2 * (ich - 0.2), 0.3, DEP, cx, t.base + k * fh - (k ? 0.15 : -0.15), -DEP / 2 - e, POCHE, og);
      for (const sx of [s0 + ich, s1 - ich]) box(0.4, Hh, DEP, sx, t.base + Hh / 2, -DEP / 2 - e, POCHE, og);
    }
    if (this.taq) return G;   // yer kesimi taqdimotda alohida (model.ts yerKesimi): relyefga ergashadi
    const s0 = iv.length ? Math.min(...iv.map(x => x.s0)) - 200 : 0, s1 = iv.length ? Math.max(...iv.map(x => x.s1)) + 200 : 2 * L;
    const mid: XY = [a[0] + u[0] * (s0 + s1) / 2, a[1] + u[1] * (s0 + s1) / 2], g = this.H(mid[0], mid[1]);
    box(s1 - s0, 12, 0.6, (s0 + s1) / 2, g - 6.05, -0.3 - e, 0x3a3733);        // yer kesimi (12 m — kadrda 4 m koʻrinadi, ostida boʻsh fon qolmasin)
    return G;
  }

  /**
   * 22.12 (egasi: «renderlar geometriya bilan birga-bir chiqsin»): Renderga ketadigan toza kadr — chizma belgilarisiz, har yuza oʻz rangida
   * (scene/tozakadr.ts), uchastkaning boʻsh yeri maysa, ochiq kanal — suv, yerda soyalar. bor — kadrdagi yuza turlari (loyiha pasporti uchun)
   */
  renderKadr(ratio = 0, kirish = false): { img: string; bor: Set<string> } { return this.withRenderMaterials(() => this.renderKadr0(ratio, kirish)); }
  private renderKadr0(ratio: number, kirish: boolean): { img: string; bor: Set<string> } {
    const live = this.liveSh, qosh = this.tozaYer(); this.setLiveShadows(true); if (this.shCatch) this.shCatch.position.y = -0.45;   // soya ushlagich yerga yaqin: past kamerada soya siljimasin
    const kocha = this.tozaKocha(), t = tozala(this.scene, kirish); if (qosh.userData.suv) t.bor.add('suv'); if (qosh.children.length) t.bor.add('yashil');
    const yuz = tozala(qosh); this.scene.add(qosh);
    try { return { img: this.snapshot(ratio), bor: t.bor }; }
    finally {
      yuz.qaytar(); kocha(); this.scene.remove(qosh); qosh.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); });
      t.qaytar(); if (this.shCatch) this.shCatch.position.y = 0; this.setLiveShadows(live);
    }
  }
  /** Joriy koʻrinish → Render: toza kadr va loyiha pasporti */
  joriyKadr(ratio = 0): { img: string; hint?: string } {
    const k = this.renderKadr(ratio), d = this.lastDoc; return { img: k.img, ...(d ? { hint: hintBilan('', d, k.bor) } : {}) };
  }
  private taq = false;
  /**
   * 22.12 («Mijozga taqdimot», src/taqdimot): taqdimotning yengil sahnasi uchun manba — loyiha va atrof «Fasad» uslubida, yozuv, tanlov va
   * shablon ranglarisiz. Obyektlar faqat fn ichida ishlatiladi; tugagach sahna foydalanuvchi qoldirgan holatga qaytadi.
   */
  taqdimotga<T>(fn: (m: TaqdimotManba) => T): T {
    this.stopLong(); const s = { look: this.look, style: this.style, album: this.album, gsOv: this.gsOv, detail: this.detail, hideGone: this.hideGone };
    const qayt = (): void => { Object.assign(this, s); this.taq = this.forceFull = false; this.applyStyle(); };
    this.look = STYLE2.fasad; this.gsOv = 'joriy'; this.detail = this.hideGone = this.taq = this.forceFull = true; this.syncBase(); this.applyStyle();
    try {
      return this.drawingShot(() => {
        const yer = this.tozaYer();
        try {
          this.applyLite(true); for (const m of yer.children) m.userData.part = m.renderOrder === 8 ? 'suv' : 'yashil';
          return fn({ loyiha: [yer, this.world], atrof: [...(this.ctx ? [this.ctx.group] : []), ...this.far], H: this.H, relyef: !!this.ctx && !!this.bundle?.terrain && !!this.lastDoc?.context.layers.relief,
            daraxt: this.daraxtTojlari(), podyezd: this.podyezdlar, quyosh: this.sunAz, ...this.taqBinolar(this.lastDoc!), old: f => this.balkonOldPlan(f),
            kesim: c => { const t = this.bldTops(), fl = new Map(this.lastDoc!.buildings.map(b => [b.id, b.floors])); return this.kesimYuza(c, t, t.map(x => fl.get(x.id)!)); } });
        } finally { tashla(yer); qayt(); }
      }, { labels: false, land: false });
    } finally { if (this.taq) qayt(); }
  }
  private taqBinolar(d: Project): Pick<TaqdimotManba, 'bino' | 'prizma'> {
    const fr = frame(d.origin), P = d.buildings.flatMap(b => b.footprint.map(fr.toLocal)), oraliq = (l: number[]): [number, number] => { const a = l.reduce((x, y) => Math.min(x, y), Infinity), b = l.reduce((x, y) => Math.max(x, y), -Infinity); return [(a + b) / 2, b - a]; };
    const [cx, w] = oraliq(P.map(p => p[0])), [cy, h] = oraliq(P.map(p => p[1])), yoq = new Set([...this.inSite.map(b => b.id), ...(d.removed ?? [])]);
    const yaqin = (this.bundle?.osm.buildings ?? []).filter(b => !yoq.has(b.id)).map(b => ({ rings: b.rings.map(r => r.map(fr.toLocal)), h: b.h })).filter(b => Math.hypot(b.rings[0][0][0] - cx, b.rings[0][0][1] - cy) < Math.hypot(w, h) / 2 + 350);
    return { bino: this.prisms(d, this.ctx?.blds ?? []).slice(d.buildings.length), prizma: this.prisms(d, yaqin) };
  }
  /**
   * 24.12 (egasi: «yoʻllar soxta»): hudud ichida saqlanishi ham, oʻchirilishi ham belgilanmagan mavjud (OSM) yoʻl loyiha koʻchasini kesib, asfaltni
   * uzib qoʻyardi. Kadrda koʻchalar mavjud yoʻllarga faqat hudud tashqarisida ulanadi; loyiha koʻchasi uchi tushgan yoʻl qoladi. Qaytaradi: avvalgi holat
   */
  private tozaKocha(): () => void {
    const d = this.lastDoc, sk = this.streetGeoKey; if (!d?.site || !d.streets.length || !sk || !this.ctx?.roads.length) return () => {};
    const fr = frame(d.origin), site = d.site.rings.map(r => r.map(fr.toLocal)), yo = tashqiYollar(this.ctx.roads, site, d.streets.map(s => s.axis.map(fr.toLocal)));
    if (!yo) return () => {};
    const sg = projectStreetsGeo(d.streets.map(st => ({ id: st.id, axis: st.axis.map(fr.toLocal), parts: profileById(st.profile).parts })), this.H, yo, { curbR: sk.curbR, site, rounds: endShapes(d) }), undo: (() => void)[] = [];
    this.world.traverse(o => { const k = o.userData.kochaQatlam as string | undefined, m = o as THREE.Mesh; if (!k) return;
      const g0 = m.geometry, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sg.layers[k] ?? [], 3)); m.geometry = g; undo.push(() => { m.geometry = g0; g.dispose(); }); });
    return () => undo.forEach(f => f());
  }
  /** Toza kadr yeri: [0] uchastka ichi (maysa), [1…] ochiq suv — hovli qoplamasi ustida, koʻcha ostida (koʻcha ostidan quvur bilan oʻtadi) */
  private tozaYer(): THREE.Group {
    const G = new THREE.Group(), d = this.lastDoc; if (!d?.site) return G;
    const fr = frame(d.origin), v2 = (r: XY[]) => r.map(p => new THREE.Vector2(p[0], p[1]));
    const yuza = (r: XY[][], c: number, lift: number, order: number) => {
      const sh = new THREE.Shape(v2(r[0])); r.slice(1).forEach(q => sh.holes.push(new THREE.Path(v2(q))));
      const m = new THREE.Mesh(drape(new THREE.ShapeGeometry(sh), this.H, lift, this.ctx ? 8 : 60), new THREE.MeshBasicMaterial({ color: c, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      m.renderOrder = order; m.frustumCulled = false; m.userData.part = c === TOZA.suv.c ? 'suv' : 'yashil'; G.add(m);
    };
    const site = d.site.rings.map(r => r.map(fr.toLocal)); yuza(site, TOZA.yashil.c, 0.05, 0.5);   // atrofdagi (OSM) qatlamlar ostida: saqlanadigan mavjud yoʻllar koʻrinib tursin
    G.userData.suv = false;
    for (const [l, ochiq] of [...yopiqSuv(d.limits).map(l => [l, false] as const), ...ochiqSuv(d.limits).map(l => [l, true] as const)]) {
      const xom: MultiPolygon = l.rings?.length ? [l.rings.map(r => r.map(fr.toLocal))] : l.axis ? bufferLocal(l.axis.map(fr.toLocal), suvEn(l) / 2 + (ochiq ? 0 : 1), false) : [];
      let kes: MultiPolygon = []; try { kes = xom.length ? polygonClipping.intersection(xom, [site]) : []; } catch { /* buzuq kontur — chizilmaydi */ }   // uchastkadan tashqarisi — atrof qatlamining ishi
      const mp = kes.map(p => p.map(r => r.slice(0, -1).map(q => [q[0], q[1]] as XY)));
      for (const p of mp) if (ochiq) { yuza(p, TOZA.suv.c, 0.36, 8); G.userData.suv = true; } else yuza(p, TOZA.yashil.c, 0.1, 3.08);   // usti yopiq — OSM arigʻi ham koʻrinmasin (3.07), yoʻl ustida emas (3.1)
    }
    return G;
  }

  /** Sahna rasmi; kadr nisbati berilsa — markazdan shu nisbatda kesiladi */
  snapshot(ratio = 0): string {
    this.stopLong();
    this.forceFull = true; this.syncShadowSize(); try { return this.snapshot0(ratio); } finally { this.forceFull = false; this.applyLite(); this.refreshLod(); this.syncShadowSize(); }
  }
  private snapshot0(ratio: number): string {
    this.applyLite(); this.refreshLod();
    // c77: varaq muharriri sozlamasi — faqat shu kadr uchun (render dan keyin qaytariladi)
    const AX = this.axoApply ? applyAxo(this.axoScene, this.axoApply, new Map(this.bldTops().map(b => [b.id, new THREE.Vector3(b.c[0], b.top + b.rise + 2, -b.c[1])])), labelSprite) : null;
    try { const c = this.rcam(); this.fitSprites(c); if (AX?.sprites.length) placeSprites(AX.sprites, c, this.host.clientWidth || 1, this.host.clientHeight || 1); this.renderer.shadowMap.needsUpdate = true; this.renderer.render(this.scene, c); }
    finally { AX?.undo(); }
    const c = this.renderer.domElement; if (!ratio) return c.toDataURL('image/png');
    const r = this.frameRect(ratio), k = c.width / (c.clientWidth || c.width), o = document.createElement('canvas');
    o.width = Math.round(r.w * k); o.height = Math.round(r.h * k);
    o.getContext('2d')!.drawImage(c, r.x * k, r.y * k, r.w * k, r.h * k, 0, 0, o.width, o.height);
    return o.toDataURL('image/png');
  }
  /**
   * 22.12: albom surati uslubi — uslub, boʻyoq, tafsilot, grafika shabloni va deraza rangi bitta qayta qurish bilan (alohida chaqirilsa
   * sahna besh marta qurilardi). win — derazalar shu rangda va hamma binoda bir xil teksturada: geometrik fasad (LOD) faqat kamera
   * yaqinidagi binolarda qurilib, bitta rasmda ikki xil bino chiqarardi. Buziladigan binolar faqat «saqlanadi va buziladi» da koʻrinadi.
   */
  shotWin: StyleDef['win'] = null;
  private shot0: { detail: boolean; gone: boolean; gs: string | null } | null = null;
  setShotStyle(q: ShotStyle): void {
    const k = !this.shot0; this.shot0 ??= { detail: this.detail, gone: this.hideGone, gs: this.gsOv };
    const win = q.win ?? null, gone = q.paint !== 'demontaj', gs = q.gs ?? null;
    if (!k && q.st === this.style && !this.look && q.paint === this.paint && q.detail === this.detail && win === this.shotWin && gone === this.hideGone && gs === this.gsOv) return;
    this.look = null; this.style = q.st; this.album = q.st !== 'rangli'; this.paint = q.paint; this.detail = q.detail; this.shotWin = win; this.hideGone = gone; this.gsOv = gs;
    this.applyStyle(); if (this.lastDoc) this.update(this.lastDoc);
  }
  /** albom suratidan keyin — sahnaning oʻz uslubi; qayta qurish drawingShotG oxirida (bir marta) */
  endShotStyle(id: SceneStyle2): void {
    const k = this.shot0; if (!k) return; this.shot0 = null;
    this.paint = null; this.shotWin = null; this.detail = k.detail; this.hideGone = k.gone; this.gsOv = k.gs; this.look = STYLE2[id] ?? STYLE2.yengil; this.syncBase(); this.applyStyle();
  }
  /**
   * 22.12 (egasi: albom aksonometriyasida model aniq koʻrinsin, atrofida ortiqcha narsa boʻlmasin): «maket» surati — scene/maket.ts.
   * Kamera alohida (ekran oynasiga bogʻliq emas); drawingShotG ichida chaqiriladi. Geometrik fasadlar (deraza, balkon) shu kadrdagi
   * binolarda qurilishi uchun sahna nishoni vaqtincha kadr markaziga qoʻyiladi (LOD shundan tanlanadi).
   */
  *maketG(K: AxoKadr, o: MaketOpts): Generator<void, string> {
    const t = this.ctl.target.clone(), s = this.ortho.userData.s, z = this.ortho.zoom, W = this.host.clientWidth || 1, Hh = this.host.clientHeight || 1;
    this.forceFull = true; this.ctl.target.set(K.c[0], K.c[2], -K.c[1]);
    this.ortho.userData.s = Math.hypot(K.w, K.h / Math.sin(K.tilt * Math.PI / 180)) / 2 / (1.728 * Math.max(1, W / Hh)); this.ortho.zoom = 1;   // viewExtent().r = kadrning yerdagi yarim diagonali
    this.applyLite(); this.refreshLod();
    try {
      return yield* maketGen({ R: this.renderer, scene: this.scene, world: this.world, ctx: this.ctx?.group ?? null, far: this.far, hide: this.grid, ground: this.ground, sun: this.sun, hemi: this.hemi, H: this.H, fog: this.fogU, drape }, K, o);
    } finally {
      this.forceFull = false; this.ctl.target.copy(t); this.ortho.userData.s = s; this.ortho.zoom = z; this.applyLite(); this.refreshLod(); this.syncShadowSize(); this.invalidate();
    }
  }
  /**
   * Uzun surat: ish ≈ 60 ms lik boʻlaklarga boʻlinadi, orada brauzer bosish va siljitishga javob beradi (17.12, egasi: «Chizmadonga oʻtish
   * juda ogʻir» — sahifa qotardi). Surat tugaguncha sahna oʻzgargan holatda turadi (Chizmadon oynasi uni yopib turadi), shuning uchun
   * ekranga chizilmaydi; sahnaga boshqa murojaat (oʻlcham, uslub, atrof, boshqa surat) uni toʻxtatib, holatni darhol qaytaradi —
   * chaqiruvchi (editor.axoStep) keyin qaytadan boshlaydi.
   */
  private long: Generator<void, void> | null = null;
  private longOn = false;
  private longDoc: Project | null = null;
  get longBusy(): boolean { return !!this.long; }
  startLong(g: Generator<void, void>): void { this.stopLong(); this.long = g; }
  /** keyingi boʻlak; true — surat tugadi (yoki yoʻq) */
  stepLong(): boolean {
    const g = this.long; if (!g || this.longOn) return true;
    let done = true; this.longOn = true;
    try { done = !!g.next().done; } finally { this.longOn = false; if (done) this.endLong(); }
    return done;
  }
  stopLong(): void {
    const g = this.long; if (!g || this.longOn) return;
    this.longOn = true; try { g.return(); } finally { this.longOn = false; this.endLong(); }
  }
  private endLong(): void { this.long = null; const d = this.longDoc; this.longDoc = null; if (d) this.update(d); }
  /** kadr toʻrtburchagi (CSS piksel, kanvas ichida) */
  frameRect(ratio: number): { x: number; y: number; w: number; h: number } {
    const W = this.host.clientWidth || 1, H = this.host.clientHeight || 1, pad = 0.92;
    let w = W * pad, h = w / ratio; if (h > H * pad) { h = H * pad; w = h * ratio; }
    return { x: (W - w) / 2, y: (H - h) / 2, w, h };
  }

  /* ---------- kamera: obyektiv, koʻz sathi, 2 nuqtali perspektiva, saqlangan koʻrinishlar ---------- */
  lens = 35;
  twoPoint = false;
  private rc = new THREE.PerspectiveCamera();
  /**
   * 22.12: Nozik — hudud varagʻi va siyoh chiziqlar yerdan bor-yoʻgʻi 0,2 m baland: 1 km dan uzoqda chuqurlik aniqligi yetmay, yer ularni
   * yutib yuborardi. Yaqin tekislik masofaga qarab suriladi; koʻcha sathida (past kamera) — avvalgidek 0,5 m.
   */
  private syncNear(): void {
    const P = this.persp, T = this.ctl.target, n = this.lk?.fine ? Math.min(40, Math.max(0.5, Math.min(P.position.distanceTo(T) * 0.006, Math.abs(P.position.y - T.y) * 0.5))) : 0.5;
    if (n === P.near || (n !== 0.5 && Math.abs(n - P.near) < 0.04 * P.near)) return; P.near = n; P.updateProjectionMatrix();
  }
  /** Chizish kamerasi: 2 nuqtali perspektivada — gorizontal qaraydi, nishon kadr markaziga linza siljishi bilan keltiriladi */
  private rcam(): THREE.Camera {
    this.syncNear();
    if (!this.twoPoint || this.cam !== this.persp) return this.cam;
    const rc = this.rc, t = this.ctl.target, W = this.host.clientWidth || 1, H = this.host.clientHeight || 1;
    rc.fov = this.persp.fov; rc.aspect = this.persp.aspect; rc.near = this.persp.near; rc.far = this.persp.far;
    rc.position.copy(this.persp.position); rc.clearViewOffset();
    rc.lookAt(t.x, this.persp.position.y, t.z); rc.updateMatrixWorld(); rc.updateProjectionMatrix();
    const yt = Math.max(-3, Math.min(3, t.clone().project(rc).y));
    rc.setViewOffset(W, H, 0, -yt * H / 2, W, H); rc.updateProjectionMatrix();
    return rc;
  }
  setLens(mm: number): void { this.lens = mm; this.persp.fov = lensFov(mm); this.persp.updateProjectionMatrix(); this.invalidate(); }
  setTwoPoint(on: boolean): void { this.twoPoint = on; this.invalidate(); }
  /** Piyoda koʻzi: yerdan 1,6 m, hozirgi yoʻnalishda nishon tomon qaraydi */
  eyeLevel(): void {
    if (this.mode !== 'persp') this.setView('persp');
    const t = this.ctl.target, p = this.persp.position, dx = t.x - p.x, dz = t.z - p.z, L = Math.hypot(dx, dz) || 1;
    // kamera binolar tashqarisida: loyiha qamrovi radiusidan nariroqda
    const box = new THREE.Box3(); this.world.children.forEach(o => { if ((o as THREE.Mesh).isMesh && o.userData.bid != null) box.expandByObject(o); });
    const R = box.isEmpty() ? 60 : Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
    const c = box.isEmpty() ? t : box.getCenter(new THREE.Vector3());
    const d = R + 45, ex = c.x - dx / L * d, ez = c.z - dz / L * d;
    const gy = (x: number, z: number) => this.H(x, -z) + 1.6;
    p.set(ex, gy(ex, ez), ez); this.ctl.target.set(c.x, gy(c.x, c.z) + 2, c.z);
    this.ctl.update(); this.invalidate();
  }
  /**
   * 17.12 (egasi: «varaqda aksonometriya doim bitta burchakdan»): kamera burchagi — kamera qaysi tomondan qaraydi.
   * az — kamera joyining nishondan yoʻnalishi (gradus, 0 — shimol, 90 — sharq; sukut akso — 225, janubi-gʻarb),
   * tilt — ufqdan balandlik burchagi (gradus; sukut akso — 39). Reja koʻrinishida — null.
   */
  axoAngle(): { az: number; tilt: number } | null {
    if (this.mode === 'plan') return null;
    const d = this.cam.position.clone().sub(this.ctl.target), hz = Math.hypot(d.x, d.z);
    const az = ((Math.atan2(d.x, -d.z) * 180 / Math.PI) % 360 + 360) % 360, tilt = Math.atan2(d.y, hz) * 180 / Math.PI;
    return { az: Math.round(az), tilt: Math.round(Math.max(5, Math.min(85, tilt))) };
  }
  /**
   * 17.12: akso kadrini loyihaga moslash — uchastka va binolar (balandligi bilan) kamera tekisligiga proyeksiyalanadi,
   * markaz va masshtab shu kadr nisbatidagi ramkaga (frameRect) sigʻadigan qilinadi. Burchak oʻzgarsa ham rasm kesilmaydi.
   */
  fitAxo(doc: Project, ratio: number): void {
    if (this.mode !== 'axo') return;
    const fr = frame(doc.origin), fh = doc.settings.floorHeight || 3, P: THREE.Vector3[] = [];
    const add = (x: number, y: number, z: number) => P.push(new THREE.Vector3(x, this.H(x, y) + z, -y));
    doc.site?.rings.forEach(r => r.forEach(p => { const q = fr.toLocal(p); add(q[0], q[1], 0); }));
    doc.buildings.forEach(b => { const top = ((b.z0 ?? 0) + Math.max(0, b.floors)) * fh; b.footprint.forEach(p => { const q = fr.toLocal(p); add(q[0], q[1], 0); add(q[0], q[1], top); }); });
    if (!P.length) return;
    const cam = this.ortho; cam.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).normalize(), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1).normalize(), t = this.ctl.target;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of P) { const d = p.clone().sub(t), x = d.dot(right), y = d.dot(up); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const sh = right.clone().multiplyScalar((x0 + x1) / 2).add(up.clone().multiplyScalar((y0 + y1) / 2));
    t.add(sh); cam.position.add(sh);
    const W = this.host.clientWidth || 1, Hh = this.host.clientHeight || 1, r = this.frameRect(ratio || W / Hh);
    const wpp = Math.max((x1 - x0) / r.w, (y1 - y0) / r.h) * 1.08;   // 4 % chet
    cam.userData.s = Math.max(10, wpp * Hh / 2); cam.zoom = 1; this.capOrtho(); this.resize();
    this.ctl.update(); this.invalidate();
  }
  /** Akso kamerasini nishon atrofida berilgan burchakka buradi (masofa va masshtab oʻzgarmaydi) */
  setAxoAngle(az: number, tilt: number): void {
    if (this.mode !== 'axo') this.setView('axo');
    const a = az * Math.PI / 180, t = Math.max(5, Math.min(85, tilt)) * Math.PI / 180;
    const dir = new THREE.Vector3(Math.sin(a) * Math.cos(t), Math.sin(t), -Math.cos(a) * Math.cos(t));
    this.ortho.position.copy(this.ctl.target).add(dir.multiplyScalar(3000)); this.ortho.up.set(0, 1, 0);
    this.ctl.update(); this.invalidate();
  }
  getCamera(): Omit<import('../core/doc').SavedView, 'id' | 'name' | 'frame'> {
    const c = this.cam === this.persp ? this.persp : this.ortho, t = this.ctl.target;
    return { mode: this.mode, pos: [c.position.x, c.position.y, c.position.z], target: [t.x, t.y, t.z], zoom: this.ortho.zoom, lens: this.lens, twoPoint: this.twoPoint, ...(this.mode === 'persp' ? {} : { half: orthoHalf(this.ortho) }) };
  }
  setCamera(v: Pick<import('../core/doc').SavedView, 'mode' | 'pos' | 'target' | 'zoom' | 'lens' | 'twoPoint' | 'half'>): void {
    this.setView(v.mode); this.setLens(v.lens); this.twoPoint = v.twoPoint;
    const c = v.mode === 'persp' ? this.persp : this.ortho;
    c.position.set(...v.pos); this.ctl.target.set(...v.target);
    // 21.12: setView hozirgi masshtabni `s` ga oʻtkazadi, shuning uchun saqlangan zoom ni ustiga qoʻyish har ochishda masshtabni siljitardi
    if (v.mode !== 'persp') { const q = savedOrtho(v); this.ortho.userData.s = q.s; this.ortho.zoom = q.zoom; this.capOrtho(); this.resize(); }
    // 22.12: nishon kameradan baland boʻlsa (koʻcha 1,6 m, pastdan yuqoriga) — boshqaruv π/2 chegarasi kamerani koʻtarib yuborardi (1,6 → 5,5 m)
    if (v.mode === 'persp' && v.target[1] > v.pos[1]) this.ctl.maxPolarAngle = Math.PI / 2 + Math.atan2(v.target[1] - v.pos[1], Math.hypot(v.target[0] - v.pos[0], v.target[2] - v.pos[2])) + 1e-4;
    this.ctl.update(); this.invalidate();
  }
}

let latT: THREE.CanvasTexture | null = null;
/** Panjara (mashrabiya) — 1,2 m katak, shaffof teshiklar */
function latticeTex(): THREE.CanvasTexture {
  if (latT) return latT;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.moveTo(32, 6); g.lineTo(58, 32); g.lineTo(32, 58); g.lineTo(6, 32); g.closePath(); g.fill();
  latT = new THREE.CanvasTexture(c); latT.wrapS = latT.wrapT = THREE.RepeatWrapping; latT.colorSpace = THREE.SRGBColorSpace;
  return latT;
}
let solarT: THREE.CanvasTexture | null = null;
/** Bitta quyosh moduli (pvlayout MOD): alyuminiy rom, 6 × 12 yacheyka; tekstura modul boʻyicha takrorlanadi */
function solarTex(): THREE.CanvasTexture {
  if (solarT) return solarT;
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d')!;
  g.fillStyle = '#c3c8cd'; g.fillRect(0, 0, 128, 256); g.fillStyle = '#1d2f4d'; g.fillRect(4, 4, 120, 248);
  g.strokeStyle = 'rgba(150,178,212,.38)'; g.lineWidth = 1; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(4 + i * 20, 4); g.lineTo(4 + i * 20, 252); g.stroke(); } for (let i = 1; i < 12; i++) { g.lineWidth = i === 6 ? 3 : 1; g.beginPath(); g.moveTo(4, 4 + i * 248 / 12); g.lineTo(124, 4 + i * 248 / 12); g.stroke(); }
  solarT = new THREE.CanvasTexture(c); solarT.wrapS = solarT.wrapT = THREE.RepeatWrapping; solarT.colorSpace = THREE.SRGBColorSpace; solarT.anisotropy = 8;
  return solarT;
}

export interface LabelStats { scale: number; levels: number[]; short: number; hidden: number }
/** hoshiya (halo) rangi toʻqmi — ustidagi yozuv och boʻlsin */
const qora = (hx: string): boolean => { const n = parseInt(hx.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 118; };
interface GLab { kind: 'block' | 'daha' | 'street' | 'num'; block: number; daha: number | null; rect: FreeRect | null; lines: Partial<Record<1 | 2 | 3, string[]>>; halo: string; hidden: boolean; g: THREE.Group | null; mesh: THREE.Mesh | null; tex: Partial<Record<1 | 2 | 3, { t: THREE.Texture; w: number; h: number }>>; level: number }
/** Yozuvdagi qisqa funksiya nomi (3-daraja) */
const USE_LABEL: Record<string, string> = { turar: 'Turar joy', yakka: 'Yakka uylar', aralash: 'Aralash', maktab: 'Maktab', mtm: 'MTM', poliklinika: 'Poliklinika', ijtimoiy: 'Ijtimoiy', savdo: 'Savdo', ofis: 'Ofis', mehmonxona: 'Mehmonxona', sport: 'Sport', yashil: 'Park', maydon: 'Skver', avtoturargoh: 'Avtoturargoh', texnik: 'Muhandislik' };

/** Matnli yorliq (ekranda doimiy oʻlchamda) */
function labelSprite(text: string, badge = false, quiet = false): THREE.Sprite {
  if (quiet) return quietBadge(text);
  const c = document.createElement('canvas'), g = c.getContext('2d')!, fs = badge ? 26 : 30;
  g.font = `600 ${fs}px Archivo, system-ui, sans-serif`; const w = Math.ceil(g.measureText(text).width) + 28;
  c.width = w; c.height = fs + 22; g.font = `600 ${fs}px Archivo, system-ui, sans-serif`;
  g.fillStyle = badge ? '#1d1d1b' : 'rgba(255,255,255,0.94)'; g.strokeStyle = '#1d1d1b'; g.lineWidth = 2; g.beginPath(); g.roundRect(1, 1, w - 2, c.height - 2, badge ? c.height / 2 : 10); g.fill(); g.stroke();
  g.fillStyle = badge ? '#ffffff' : '#1d1d1b'; g.textBaseline = 'middle'; g.fillText(text, 14, c.height / 2 + 1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.own = true;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: badge, sizeAttenuation: false }));
  const k = badge ? 0.5 : 0.55; sp.userData.px = [c.width * k, c.height * k]; sp.center.set(badge ? 0.5 : 0, 0); sp.renderOrder = 50;
  return sp;
}

/** 08.12: sokin harf belgisi (P, V) — kichik, och fon, ingichka kulrang chiziq */
function quietBadge(text: string): THREE.Sprite {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, fs = 18;
  g.font = `600 ${fs}px Archivo, system-ui, sans-serif`; const w = Math.max(fs + 10, Math.ceil(g.measureText(text).width) + 14);
  c.width = w; c.height = fs + 10; g.font = `600 ${fs}px Archivo, system-ui, sans-serif`;
  g.fillStyle = 'rgba(255,255,255,0.82)'; g.strokeStyle = 'rgba(110,107,100,0.7)'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(1, 1, w - 2, c.height - 2, c.height / 2); g.fill(); g.stroke();
  g.fillStyle = '#6e6b64'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(text, w / 2, c.height / 2 + 1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.own = true;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, sizeAttenuation: false, transparent: true }));
  sp.userData.px = [c.width * 0.5, c.height * 0.5]; sp.center.set(0.5, 0); sp.renderOrder = 50;
  return sp;
}

/** Koʻp qatorli yorliq (kvartal kartochkasi): birinchi qator qalin; ekranda doimiy oʻlchamda, markazi nuqtada */
function labelCard(lines: string[]): THREE.Sprite {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, fs = 22, lh = 27, pad = 12;
  const font = (i: number) => `${i === 0 ? 700 : 500} ${fs}px Archivo, system-ui, sans-serif`;
  let w = 0; lines.forEach((t, i) => { g.font = font(i); w = Math.max(w, g.measureText(t).width); });
  c.width = Math.ceil(w) + pad * 2; c.height = lh * lines.length + pad;
  g.fillStyle = 'rgba(255,255,255,0.9)'; g.strokeStyle = 'rgba(29,29,27,0.55)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(1, 1, c.width - 2, c.height - 2, 8); g.fill(); g.stroke();
  g.textBaseline = 'middle'; g.textAlign = 'center';
  lines.forEach((t, i) => { g.font = font(i); g.fillStyle = i === 0 ? '#1d1d1b' : '#4a4843'; g.fillText(t, c.width / 2, pad / 2 + lh * (i + 0.5)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.own = true;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, sizeAttenuation: false }));
  sp.userData.px = [c.width * 0.5, c.height * 0.5]; sp.center.set(0.5, 0.5); sp.renderOrder = 49;
  return sp;
}
/** Halqaning eng tor kengligi (OBB qisqa tomoni), m — yozuv sigʻish tekshiruvi uchun */
/**
 * 22.12: gazon panjarasi (yuk koʻtaradigan maysa) belgisi — koʻpburchak ustida s m qadamli toʻr: tashqi halqaning eng uzun cheti
 * (alleya) boʻylab va unga tik. Chiziqlar dunyo boshidan s ga karrali — qoʻshni boʻlaklarda bir tekis. Relyef boʻylab ≤ 6 m boʻlaklarga
 * boʻlinadi. Natija — LineSegments uchun (x, H + lift, −y) juftlari.
 */
function hatchGrid(mp: XY[][][], s: number, Hf: HeightFn, lift: number): number[] {
  const out: number[] = [];
  for (const poly of mp) {
    const rings = poly.filter(r => r.length >= 3); if (!rings.length) continue;
    const o = rings[0]; let u: XY = [1, 0], L = 0;
    for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > L) { L = l; u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; } }
    const n: XY = [-u[1], u[0]];
    for (const [d, e] of [[u, n], [n, u]] as [XY, XY][]) {   // d — chiziq yoʻnalishi, e — qadam yoʻnalishi
      let e0 = Infinity, e1 = -Infinity; for (const r of rings) for (const p of r) { const v = p[0] * e[0] + p[1] * e[1]; e0 = Math.min(e0, v); e1 = Math.max(e1, v); }
      for (let k = Math.ceil(e0 / s); k * s <= e1; k++) {
        const c = k * s, ts: number[] = [];
        for (const r of rings) for (let i = 0; i < r.length; i++) {
          const a = r[i], b = r[(i + 1) % r.length], ae = a[0] * e[0] + a[1] * e[1] - c, be = b[0] * e[0] + b[1] * e[1] - c;
          if ((ae < 0) === (be < 0)) continue;
          const t = ae / (ae - be), ad = a[0] * d[0] + a[1] * d[1], bd = b[0] * d[0] + b[1] * d[1]; ts.push(ad + (bd - ad) * t);
        }
        ts.sort((x, y) => x - y);
        const P = (t: number): XY => [e[0] * c + d[0] * t, e[1] * c + d[1] * t];
        for (let j = 0; j + 1 < ts.length; j += 2) {
          const t0 = ts[j], t1 = ts[j + 1]; if (t1 - t0 < 0.05) continue;
          const m = Math.max(1, Math.ceil((t1 - t0) / 6));
          for (let q = 0; q < m; q++) { const p0 = P(t0 + (t1 - t0) * q / m), p1 = P(t0 + (t1 - t0) * (q + 1) / m); out.push(p0[0], Hf(p0[0], p0[1]) + lift, -p0[1], p1[0], Hf(p1[0], p1[1]) + lift, -p1[1]); }
        }
      }
    }
  }
  return out;
}
function minExtent(r: XY[]): number {
  let best = Infinity;
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    let lo = Infinity, hi = -Infinity, lo2 = Infinity, hi2 = -Infinity;
    for (const p of r) { const t = p[0] * u[0] + p[1] * u[1], v = -p[0] * u[1] + p[1] * u[0]; lo = Math.min(lo, t); hi = Math.max(hi, t); lo2 = Math.min(lo2, v); hi2 = Math.max(hi2, v); }
    best = Math.min(best, hi - lo, hi2 - lo2);
  }
  return best;
}

/** depth — binolar orqasida yashirinsin (reja chiziqlari); chizilayotgan shakl (preview) uchun false.
 *  23.12: ustda turadigan har narsa (depthTest: false) shaffof navbatda boʻlishi shart — aks holda «Nozik»dagi hudud varagʻi (finePlate, shaffof) uni renderOrder ga qaramay yopadi */
function line(pts: XY[], color: number, lift: number, closed: boolean, order: number, H: HeightFn = () => 0, depth = true): THREE.Line {
  const v = pts.map(p => new THREE.Vector3(p[0], H(p[0], p[1]) + lift, -p[1])); if (closed && v.length) v.push(v[0].clone());
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(v), new THREE.LineBasicMaterial({ color, depthTest: depth, transparent: !depth }));
  l.renderOrder = order; return l;
}

/**
 * Tekis shaklni relyefga yotqizish: uchburchaklarni qirrasi `maxEdge` m dan oshmaguncha boʻlib,
 * har uchini relyef balandligiga koʻtaradi (aks holda katta uchburchak tepaliklar ichida yoʻqoladi).
 */
/** 08.12: boʻlak (toʻrtburchak) oʻrtasida ikki yoʻnalish strelkasi — har yarmida oʻz yoʻnalishi (oʻngdan harakat); qisqa tomoni — eni */
export function aisleArrows(q: XY[], lp: number[], z: (p: XY) => number): void {
  if (q.length !== 4) return;
  const e1 = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), e2 = Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]);
  const [a, b, c, d] = e1 >= e2 ? [q[0], q[1], q[2], q[3]] : [q[1], q[2], q[3], q[0]], len = Math.max(e1, e2), wid = Math.min(e1, e2);
  if (len < 8 || wid < 3) return;
  const u: XY = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], m: XY = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4], v: XY = [(d[0] - a[0]) / wid, (d[1] - a[1]) / wid];
  const lanes = wid >= 5.5 ? [-1, 1] : [0], L = Math.min(4, len * 0.3), hh = Math.min(0.9, wid * 0.15);
  // 09.12 (egasi: «yoʻnalish britancha boʻlib qolgan, bizda oʻng tomonlama harakat»): +u yoʻnalishdagi tasma u ning oʻng tomonida —
  // v chap tomonga qarasa (toʻrtburchak soat strelkasiga teskari), +v tasmasi −u yoʻnalishda
  const left = u[0] * v[1] - u[1] * v[0] > 0 ? -1 : 1;
  for (const k of lanes) {
    const sg = k === 0 ? 1 : k * left, o: XY = [m[0] + v[0] * k * wid / 4, m[1] + v[1] * k * wid / 4], dx = u[0] * sg, dy = u[1] * sg;
    const t0: XY = [o[0] - dx * L / 2, o[1] - dy * L / 2], t1: XY = [o[0] + dx * L / 2, o[1] + dy * L / 2];
    const seg = (p: XY, q2: XY) => lp.push(p[0], z(p), -p[1], q2[0], z(q2), -q2[1]);
    seg(t0, t1); for (const s2 of [1, -1]) seg(t1, [t1[0] - dx * 1.1 - dy * s2 * hh, t1[1] - dy * 1.1 + dx * s2 * hh]);
  }
}
function drape(g0: THREE.BufferGeometry, H: HeightFn, lift: number, maxEdge: number): THREE.BufferGeometry {
  const src = g0.index ? g0.toNonIndexed() : g0; g0.dispose();
  const p = src.attributes.position as THREE.BufferAttribute;
  type V = [number, number];
  let tris: [V, V, V][] = [];
  for (let i = 0; i < p.count; i += 3) tris.push([[p.getX(i), p.getY(i)], [p.getX(i + 1), p.getY(i + 1)], [p.getX(i + 2), p.getY(i + 2)]]);
  src.dispose();
  const L = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1]), M = (a: V, b: V): V => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  for (let guard = 0; guard < 12; guard++) {
    let split = false; const nt: [V, V, V][] = [];
    for (const [a, b, c] of tris) {
      if (Math.max(L(a, b), L(b, c), L(c, a)) <= maxEdge || nt.length > 60000) { nt.push([a, b, c]); continue; }
      split = true; const ab = M(a, b), bc = M(b, c), ca = M(c, a);
      nt.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
    }
    tris = nt; if (!split) break;
  }
  const pos = new Float32Array(tris.length * 9); let k = 0;
  for (const t of tris) for (const v of t) { pos[k++] = v[0]; pos[k++] = H(v[0], v[1]) + lift; pos[k++] = -v[1]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); return g;
}

/**
 * 09.12: hovli boʻlagi (kontur + teshiklar) geometriyasi — ShapeGeometry oʻrniga toʻgʻridan-toʻgʻri earcut (Shape/Path egri chiziqlari,
 * Vector2 massivlari va keyingi toNonIndexed yoʻq): 183 binoli loyihada 988 boʻlak 100 ms → ~25 ms. Relyef (maxEdge) boʻlsa — drape orqali
 */
function fillGeo(poly: XY[][], H: HeightFn, lift: number, maxEdge: number): THREE.BufferGeometry {
  const outer = poly[0].map(p => new THREE.Vector2(p[0], p[1])), holes = poly.slice(1).map(h => h.map(p => new THREE.Vector2(p[0], p[1])));
  const tris = THREE.ShapeUtils.triangulateShape(outer, holes), pts = holes.length ? outer.concat(...holes) : outer;
  if (maxEdge < 1e8) {
    const pos = new Float32Array(pts.length * 3); pts.forEach((p, i) => { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(tris.flat());
    return drape(g, H, lift, maxEdge);
  }
  const out = new Float32Array(tris.length * 9); let k = 0;
  for (const t of tris) for (const i of t) { const p = pts[i]; out[k++] = p.x; out[k++] = H(p.x, p.y) + lift; out[k++] = -p.y; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); return g;
}

/** Relyefga yopishishi uchun uzun qirralarni boʻlish */
function densify(pts: XY[], step: number, closed = false): XY[] {
  const out: XY[] = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i]; out.push(a);
    if (i === n - 1 && !closed) break;
    const b = pts[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.floor(L / step);
    for (let j = 1; j < k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
  }
  return out;
}

type GeoSet = Partial<Record<Layer, THREE.BufferGeometry>>;
/** tom ustqurmalari mazmuni imzosi (setRoofBoxes solishtiruvi va bino keshi kaliti) */
/** 10.12: keshdagi obyektlarni qaytarish — roʻyxat boʻsh boʻlishi mumkin (koʻchasiz, parkovkasiz loyiha): `add()` argumentsiz chaqirilsa three.js konsolga xato yozadi */
const addAll = (to: THREE.Object3D, objs: THREE.Object3D[]): void => { if (objs.length) to.add(...objs); };
const rbSig = (bx: RoofBox[]): string => bx.map(x => `${x.kind}${x.h}:${x.ring.map(p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(';')}`).join('|');
const isHouseB = (b: Project['buildings'][number]): boolean => !!b.gen && (b.gen.kind === 'uy' || b.gen.kind === 'taunhaus');
/** 09.12: hovli boʻlaklari memosi — bucket kaliti boʻyicha tayyor geometriyalar va yongʻin yoʻli konturlari */
type YardMemo = { fills: { bk: string; c: number; order: number; g: THREE.BufferGeometry }[]; fire: XY[][]; /** 22.12: alleya maysasidagi gazon panjarasi toʻri (x, z, −y juftlari) */ grid?: number[] };
/** tom cheti: devor halqasidan e m tashqarida (karniz chiqishi) */
const eaveRing = (r: XY[], e: number): XY[] | null => { const c = signedArea(r) < 0 ? [...r].reverse() : r; return offsetEdges(c, c.map(() => -e), true); };
interface BCtx { doc: Project; fr: ReturnType<typeof frame>; fh: number; aniso: number; TP: TierPart[][]; /** tutash binolarning yaxlit qiya tomi (har bino — oʻz qismi) */ GR: Map<string, RoofPart>; /** 07.12 (T2): tom ustqurmalari */ RB: Map<string, RoofBox[]>; P3: Prism3[]; SM: ReturnType<typeof seams>; smOf: Map<string, number>; focus: boolean; st: SceneStyle; plain: boolean; toV2: (p: XY) => THREE.Vector2; /** «Nozik»: pogʻonali binolarning qoʻshnilari (`fineNear`) va binolar chegarasi */ FN?: Map<number, { parts: FinePart[]; near: FinePart[] } | null>; BB?: number[][]; }
/** Fasad massivlari → Float32 BufferGeometry (keshda; disposeGroup ularni oʻchirmaydi) */
function toGeoSet(g: FacadeGeo): GeoSet {
  const out: GeoSet = {};
  (Object.keys(g) as Layer[]).forEach(L => {
    const d = g[L]; if (!d.pos.length) return;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2)); geo.computeVertexNormals();
    geo.computeBoundingSphere(); geo.userData.cache = true; out[L] = geo;
  });
  return out;
}
function disposeGeoSet(s: GeoSet): void { Object.values(s).forEach(g => g?.dispose()); }

/**
 * Guruhni boʻshatish (ichki guruhlar bilan): keshdagi geometriya va materiallar (userData.cache) saqlanadi,
 * yorliqlarning oʻz kanvas teksturalari (userData.own) GPU dan oʻchiriladi — aks holda har yangilanishda xotira oqib ketadi.
 */
/** 18.11 (T2b): guruhni sahnadan darhol boʻshatadi, geometriya va materiallarni keyin (boʻsh vaqtda, boʻlib-boʻlib) yoʻq qiladi */
function retireGroup(g: THREE.Group): void {
  const tmp = new THREE.Group(); for (const o of g.children.slice()) { g.remove(o); tmp.add(o); }
  if (!tmp.children.length) return;
  const ric = (globalThis as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  const run = () => disposeGroup(tmp);
  if (ric) ric(run, { timeout: 1500 }); else setTimeout(run, 60);
}
function disposeGroup(g: THREE.Group): void {
  g.children.slice().forEach(o => {
    g.remove(o);
    o.traverse(x => {
      const m = x as THREE.Mesh;
      if (m.geometry && !m.geometry.userData.cache && !(x as THREE.Sprite).isSprite) m.geometry.dispose();
      const fg = x.userData.fullGeo as THREE.BufferGeometry | undefined; if (fg && fg !== m.geometry) fg.dispose();   // 22.11: uzoq koʻrinishda toj almashtirilgan boʻlsa
      const mat = m.material as (THREE.Material & { map?: THREE.Texture | null }) | THREE.Material[] | undefined;
      for (const y of (Array.isArray(mat) ? mat : mat ? [mat] : []) as (THREE.Material & { map?: THREE.Texture | null })[]) {
        if (y.userData.cache) continue;
        if (y.map?.userData.own) y.map.dispose();
        y.dispose();
      }
    });
  });
}
function pointInRing(p: XY, r: XY[]): boolean { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }
function segDist(p: XY, a: XY, b: XY): number { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]); }

/**
 * Past qavatli uy fasadi (31.10, egasi: «ushbu tiplarga ham fasad dizayni — fasad, oyna, balkon, milliyda ayvon, tom, materiallar»):
 * har tashqi devorda derazalar (1,2 × 1,4 m, tokcha 0,9 m, qadam ~3 m — andoza), eng uzun devorda eshik, ayvon (2,4 m, ustunlar ~2,5 m),
 * 2+ qavatda balkon. Qoʻshni uyga tutash (umumiy) devorda deraza yoʻq. Bitta mesh, ranglar — vertex rangi (sahna yengil).
 */
export function houseDetail(b: Project['buildings'][number], r0: XY[], base: number, fh: number, others: XY[][], plain: boolean): THREE.Mesh | null {
  const r = signedArea(r0) > 0 ? r0 : [...r0].reverse(), n = r.length, P: number[] = [], Cc: number[] = [];
  const col = (hex: number) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
  const GLASS = col(plain ? 0xcfd3d6 : 0x3d4a55), DOOR = col(plain ? 0xd9d4ca : 0x7a5537), WOOD = col(plain ? 0xe8e4dc : 0xa27a52), SLAB = col(plain ? 0xf1efea : 0xe9e2d4);
  const quad = (a: number[], b2: number[], c: number[], d: number[], k: number[]) => { P.push(...a, ...b2, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) Cc.push(...k); };
  const V = (p: XY, z: number): number[] => [p[0], z, -p[1]];
  const box = (p: XY, u: XY, w: number, dpt: number, z0: number, z1: number, k: number[]) => {   // toʻrtburchak quti: p — markaz, u — yoʻnalish
    const nn: XY = [-u[1], u[0]], c = [[-w / 2, -dpt / 2], [w / 2, -dpt / 2], [w / 2, dpt / 2], [-w / 2, dpt / 2]].map(([a, d]) => [p[0] + u[0] * a + nn[0] * d, p[1] + u[1] * a + nn[1] * d] as XY);
    for (let i = 0; i < 4; i++) { const a = c[i], d = c[(i + 1) % 4]; quad(V(a, z0), V(d, z0), V(d, z1), V(a, z1), k); }
    quad(V(c[0], z1), V(c[1], z1), V(c[2], z1), V(c[3], z1), k);
  };
  const party = (a: XY, b2: XY) => { const m: XY = [(a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2]; return others.some(o => { for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length], dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((m[0] - p[0]) * dx + (m[1] - p[1]) * dy) / L2)); if (Math.hypot(p[0] + dx * t - m[0], p[1] + dy * t - m[1]) < 0.5) return true; } return false; }); };
  const edges = Array.from({ length: n }, (_, i) => { const a = r[i], b2 = r[(i + 1) % n], L = Math.hypot(b2[0] - a[0], b2[1] - a[1]); return { a, b: b2, L, u: [(b2[0] - a[0]) / (L || 1), (b2[1] - a[1]) / (L || 1)] as XY, o: [(b2[1] - a[1]) / (L || 1), -(b2[0] - a[0]) / (L || 1)] as XY, party: L < 0.5 || party(a, b2) }; }).filter(e => e.L >= 2.4 && !e.party);
  if (!edges.length) return null;
  const front = edges.reduce((x, y) => y.L > x.L ? y : x);
  const back = edges.reduce((x, y) => (y.o[0] * front.o[0] + y.o[1] * front.o[1]) < (x.o[0] * front.o[0] + x.o[1] * front.o[1]) ? y : x);
  const off = 0.04, floors = Math.max(1, b.floors);
  for (const e of edges) {
    const cnt = Math.max(1, Math.floor((e.L - 1.2) / 3)), step = e.L / cnt;
    for (let f = 0; f < floors; f++) for (let k = 0; k < cnt; k++) {
      const t = step * (k + 0.5), z0 = base + f * fh;
      const isDoor = e === front && f === 0 && k === Math.floor(cnt / 2);
      const w = isDoor ? 1.0 : 1.2, zb = isDoor ? z0 + 0.05 : z0 + 0.9, zt = isDoor ? z0 + 2.15 : z0 + 2.3;
      const p0: XY = [e.a[0] + e.u[0] * (t - w / 2) + e.o[0] * off, e.a[1] + e.u[1] * (t - w / 2) + e.o[1] * off], p1: XY = [e.a[0] + e.u[0] * (t + w / 2) + e.o[0] * off, e.a[1] + e.u[1] * (t + w / 2) + e.o[1] * off];
      quad(V(p0, zb), V(p1, zb), V(p1, zt), V(p0, zt), isDoor ? DOOR : GLASS);
    }
  }
  // ayvon: hovli uyda (L shakl) sukut — hovli tomonda
  const ay = b.ayvon ?? (r.length >= 6 ? 'hovli' : 'yoq');
  if (ay !== 'yoq') {
    const e = ay === 'old' ? front : back, D = 2.4, span = Math.max(2.4, e.L * 0.8), t0 = (e.L - span) / 2, zt = base + Math.min(fh, 3.2);
    const c = (t: number, d: number): XY => [e.a[0] + e.u[0] * t + e.o[0] * d, e.a[1] + e.u[1] * t + e.o[1] * d];
    box(c(t0 + span / 2, D / 2), e.u, span, D, zt - 0.18, zt, SLAB);   // tom (taxta)
    box(c(t0 + span / 2, D / 2), e.u, span, D, base, base + 0.3, SLAB);   // supa
    const np = Math.max(2, Math.round(span / 2.5) + 1);
    for (let k = 0; k < np; k++) box(c(t0 + 0.15 + (span - 0.3) * k / (np - 1), D - 0.15), e.u, 0.22, 0.22, base + 0.3, zt - 0.18, WOOD);   // ustunlar
  }
  if (b.bal && floors >= 2) {   // balkon: orqa devorda 2-qavatda
    const e = back, w = Math.min(3.6, e.L * 0.5), c: XY = [e.a[0] + e.u[0] * e.L / 2 + e.o[0] * 0.6, e.a[1] + e.u[1] * e.L / 2 + e.o[1] * 0.6];
    box(c, e.u, w, 1.2, base + fh - 0.15, base + fh, SLAB);
    box([c[0] + e.o[0] * 0.55, c[1] + e.o[1] * 0.55], e.u, w, 0.08, base + fh, base + fh + 1.0, WOOD);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = true; m.userData.houseDetail = true;
  return m;
}
