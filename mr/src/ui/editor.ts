/**
 * Loyiha oynasi: chapda qadamlar qatori, yonida qadam paneli, markazda sahna, pastda koʻrsatkichlar.
 * Qadam almashganda faqat panel almashadi — sahna, kamera va hujjat joyida qoladi.
 */
import { withPN } from '../core/plannorm';
import { NOT_DBN, UA_DAYLIGHT, UA_DEAD, UA_GREEN, UA_GREEN_PP, uaGreenPP, UA_GREEN_SRC, UA_HOUSEHOLD, UA_SOC_SRC, UA_SUN_H, uaPeople } from '../core/uanum';
import { dbnStreet } from '../norms/sets';
import { APPS, OPENS, type App } from './apps';
import { siteCondResults, isSiteRule } from '../norms/sitecond';
import polygonClipping from 'polygon-clipping';
import { repairGen } from '../core/normfix';
import { langMenu } from './langmenu';
import { bLevels, levelZ, floorAt, groundH, antresolSplit, hasAntresol, ANTRESOL_SHARE, ANTRESOL_MIN_H } from '../core/levels';
import type { Building, LngLat, Project, Garage, Street, SiteSection } from '../core/doc';
import { Store } from '../core/store';
import { CommandError, apply as applyCmd } from '../core/commands';
import { frame, type XY } from '../core/geo';
import { korinishVga, korColor, korStat, KOR_COLS, type KorJob, type KorOut } from '../core/korinish';
import { staleGen, spacingIssues } from '../core/spacing';
import type { Obstacle3 } from '../core/genfix';
import { reconcileKeep, type KeepCand } from '../core/keep';
import { Scene3D, STYLES2, STYLE_DEFAULT, STYLE_V, startStyle, FRAMES, LENSES, type ViewMode, type SceneStyle, type SceneStyle2 } from '../scene/scene';
import { autosave, exportJSON, cachePut, cacheGet, putProject, getLayerData, putLayerData, deleteLayerData, type AutoSaver } from '../storage/db';
import { parseTopo, planTopo, mergeTopo, fitXyz, fitFromCity, cityFitOf, topoCrsLabel, TOPO_ACCEPT, type TopoMeta, type TopoRaw, type PlanLine } from '../core/topo';
import { openTopoFit, cityMem, rememberCity } from './topofit';
import { dwgReady, localDwg } from './dwgService';
import { applyPads, padGround, padBalanceZ, PAD_SLOPES, type Pad } from '../core/pads';
import { openChzProjects } from './chzprojects';
import { otishTo, otishRun, otishShu } from './otish';
import { sheetGrade, vedomost } from '../core/gradesheet';
import { gradeRules } from '../core/graderules';
import { projectEstimate, feasQuantities, stageGfa, moneyScale, RATE0, CLASS0, HOUSING_CLASS, type CostSet, type CostIn, type Tri } from '../core/cost';
import { costTable, costChartSvg, costXlsxRows, type CostSheetIn } from '../core/costsheet';
import { feasibility, type Feas, type FeasSet, SALES_PCT0, PARK_SOLD0, TARGET0 } from '../core/feas';
import { withStages, trustText } from '../core/trust';
import { PLACES, YT_CODE, autoPlace } from '../core/market';
/** «2024-07» → «07.2024»; «2026» → «2026» */
const monthYear = (at: string | null): string => { if (!at) return '—'; const [y, m] = at.split('-'); return m ? `${m}.${y}` : y; };
import { cashflow, type Flow, type FlowSet } from '../core/cashflow';
import { sensitivity, type Sens } from '../core/sensitivity';
import { sensXlsxRows, sensSheet, type SensSheetIn } from '../core/senssheet';
import { albomSwot, swot, SWOT_Q, SWOT_NAME, type SwotFacts, type SwotSet } from '../core/swot';
import { bozorJoy, joyFakt, kochirishFakt, yashilFakt } from '../core/swotfakt';
import { swotXlsxRows, swotSheet, swotText, type SwotSheetIn } from '../core/swotsheet';
import { feasXlsxRows, feasSheet, type FeasSheetIn } from '../core/feassheet';
import { tia } from '../core/tia';
import { obodSummary, obodAreas, type ObodGid } from '../core/obod';
import { obodBlock, obodMini, secList } from './obodui';   // 10.12: boʻlimlar — bosib ochiladi, obodonlashtirish — guruhlangan blok
import { tiaSheet, tiaXlsxRows, type TiaSheetIn } from '../core/tiasheet';
import { stageSums } from '../core/stagesheet';
import { ageChartSvg, needs, needTable } from '../core/aholi';
import { svcTabs, fitSvcTabs, svcTabOrder, SVC_TABS, type SvcTab, type SvcTabId } from './svctabs';
import { mrXizmatlar, xizmatlarNav, type XizmatId } from './xizmatlar';
import { cloudSync, svcDirty, getLink, info as cloudInfo, download as cloudDownload, type CloudSync } from '../storage/cloud';
import { askConflict, askNewer, saveText } from './cloudui';
import { shareDialog } from './shareui';
import { teamPanel, stepStrip, type TeamPanel, type TeamTab } from './teamui';
import { inboxButton, takeFocus } from './inboxui';
import { getVia, canWrite } from '../storage/via';
import { Compute, type Computed } from '../workers/compute';
import { paintLegend, type LegendItem } from '../core/axopaint';
import { resolveAxo, type AxoEdit, type AxoPick } from '../core/axoedit';
import { UA_FIRE_CLS, UA_RULES, uaResults, uaLowFire } from '../norms/ua';
import { levelOf, SITE_COND_FIELDS, cleanSiteCond, siteCondCount, type NormSet, type SiteCond } from '../norms/sets';
import { CONCEPT_NOTE, abroadRules, RULES, spacingBadIds, GREEN_86, type Result, type FixId } from '../norms/rules';
import { h, IC, icl, svgIcon, fmt, toast, download } from './dom';
import { kutYoz } from './kolba';
import { longList, llState, type LLItem } from './longlist';
import { clampLong } from './clamp';
import { PanelSkrol, detKalit } from './skrol';
import { STEPS, BUILT_PHASE, type StepDef } from './steps';
import { getRejim, stepIn, rejimEl } from './rejim';
import { openSvc, isDesktop } from './desktop';
import { siteAccess, accessVerdict, type Access } from '../core/access';
const HAJM = () => STEPS.find(x => x.id === 'hajm')!;
import { tr, tf, getLang, setLang, setCite, type Lang } from '../i18n';
import { toggleTheme, isDark, onTheme } from './theme';
import { openSettings, whoOf, initialOf, ICON_GEAR, type SetOpts } from './settings';
import { qurilma, toliqTanla, toliqmi } from './telefon/qurilma';
import type { Telefon } from './telefon/telefon';
import type { YordamchiHost } from './telefon/yordamchi';
import type { Planshet } from './planshet/planshet';
import { startTour } from './tour';   // 08.12: bitta Sozlamalar oynasi
import { soz } from './jonli/soz';
import { dropdown, range, stepper, sw } from './controls';
import { pg } from './pictos';
import { LABEL_MODES } from '../core/labels';
import { ClickTool, LineTool, PolygonTool, RectTool, AxisTool, MeasureTool, SectionLineTool, StripTool, showHud, type Tool } from './tools';
import { stripSections } from '../core/stripline';
import { suvEn } from '../core/pasport';
import { szzOf, suvZones, objZone, OBJ, OBJ_BY, OBJ_GROUPS, OQOVA_Q, SUV_NAMES, SUV_Q, SUV_QS, limitAreaHa, isActive, limitZones, bufferLocal, SZZ_DENY, type Limit, type LimitKind, type SuvType, type ObjGroup } from '../core/limits';
import { computePlan, pointIn, offsetLine, safeUnion, type PlanGeo, type Block } from '../core/plan';
import type { MultiPolygon } from 'polygon-clipping';
import { lowriseAlong, lowP, LOW, type LowKind } from '../core/lowrise';
import { accessStreet, innerStreets } from '../core/rowaccess';
import { denyZone, clipToSzz, szzBelt, usableOf, splitByDeny } from '../core/szzgen';
import { LOGI, logiType, prodSzz } from '../core/logistics';
import { PROD } from '../core/prodcheck';
import { housePlan, housePlanSvg, partySide } from '../core/lowplan';
import { applyRoadEdits, vtxOp, cutBetween, type VtxOp } from '../core/roadedit';
import { priorityLabels, roundInfo } from './roundInfo';
import { deadEnds, endShapes, ROUND, roundKind, streetNodes, type EndKind, type EndShape, type StNode } from '../core/streetends';
import { CATS, checkProfile, PROFILES, profileById, profileWidth, setUserProfiles, type Profile } from '../core/profiles';
import { GRID_PRESETS, DEFAULT_GRID, gridStreets, gridVariants, autoAngle, gridStreetsAround, lineHitsRing, profileForOsm, perimeterAxis, type GridParams, type GridAnchor, type GridStreet, anchorAligned, anchorAngle, outside } from '../core/gridgen';
import { insolCompass, type Compass } from '../core/kompas';
import { FIRE_CLS, isLowHouse, lowFireNeed } from '../core/firedist';
import { stageRows, normLine } from '../core/sheet';
import { proposeStages, stagePlan, STAGE_GFA0 } from '../core/phasing';
import { lenLimit, heightLimit, SYS, SYS_UA, projLimit, sysName, SEIS_PLACES, seisKey, seisByKey, seisForDistrict, socialFloorLimit } from '../core/seysmik';
import { uaSeis, uaSeisText } from '../core/uaseysmik';
import { CONSTRUCT_SYS } from '../core/doc';
import { PRESET_PROFILES } from '../core/presets';
import { sectionSvg, PART_NAME } from './section';
import { ZONE_COL } from '../scene/scene';
import { gstylePicker } from './gstylepick';
import { qatlamBor } from '../qatlamlar/bor';
import { gstyleById, useColorOf, sceneBase } from '../core/gstyle';
import { FOG_R, fogRange } from '../scene/fog';
import { clipLine } from '../scene/context3d';
import type { Use, ZoneLabel, RoundKind } from '../core/doc';
import { autoSetback, blockStreetWidth, SB_HW, edgeKinds, edgeMain, boundaryNeed, azOf, insetVar, sb79Applies, edgeHeights, type AutoSetback, type EdgeKind } from '../core/setback';
import { DEFAULT_GEN, UG_STREET, UG_SIDE, generate, minWidth, usePreset, typoAllowed, useCompatible, PARK_NAME, TYPO_NAME, type GenParams, type ParkingKind, type Typology } from '../core/generator';
import { PARK_MOD, PARK_MODS, isTashkent } from '../core/parking';
import { openLot, DRIVE_W, type LotCover } from '../core/openlot';
/** 09.12: «Avtoturargoh» parseli panel holati — tur, qavatlar; ochiq uchun variant (joy burchagi, daraxt, yashil tasma, qoplama) */
type MlSt = { t: 'ochiq' | 'kop'; f: number; mod: 'p90' | 'p60' | 'p45'; trees: number; strip: boolean; cover: LotCover };
import { sizeGarage } from '../core/garagedoc';
import { garagesHit } from '../core/garajdaraxt';
import { mlParking, need413, pct5, ML, lotM2, trimT30, ringDist, type T30Obs } from '../core/mlpark';
import { autoEntries, entryReport, hasEntryRules, isUg } from '../core/parkenv';
import { insetRobust } from '../core/offset';
import { genRing } from '../core/slits';
import { saveMrReturn, consumeMrBack } from './mrback';
import { svcHref, svcLinks } from '../core/projctx';
import { zanjirYoz } from '../core/obyekt';   // Zanjir 1-bosqich (06.12): obyekt almashinuvi reyestri — faqat yozuv
import { USES, useDef, resShare } from '../core/uses';
import { gridAngle, merge, splitPath, splitByZones, parcelVariants, type GridMode, type ParcelMethod, type ParcelVariant } from '../core/parcels';
import { computeWhole } from '../core/plan';
import { gradeProject, gradeSet, gradeCells, surfLimits, SOILS, SOIL_NAME, RAIN_COLS, GRADE_BINS, type GradeResult, type Terrain } from '../core/gradeplan';
import { roadStubs, type Stub } from '../core/roadstubs';
import { daySteps, insolation, localToUtcAt, sunPosition, type Prism } from '../core/sun';
import { placeOf, placeLabel, seasonMonth } from '../core/place';
import { projNorm, uaOffer } from '../core/projnorm';
import { LAWSON, PED_FACTOR, WIND_MAX_KM, lawsonClass, nearestStation, prevailing, rumbName, sampleWind, windField, type Climate, type Station, type WindJob, type WindOut } from '../core/wind';
import { windAt, windSrcLine, srcAttr, srcShort, type WindAt, type WindSrc } from '../core/windsrc';
import { INSOL_BINS } from '../scene/scene';
import { floorPlanSvg, sectionChecks, checkKey, hasChecks, primeChecks, floorGroups, groupName, floorTypeOf, FLOOR_NAME, APT_FILL } from '../core/floorplan';
import { openAlbum, genplanSvg, type AlbumOpts, type InsolView } from './album';
import { injectCss as injectChzCss } from './chzsend';
import { facadeSegs } from '../core/sectionplan';
import { homeIds } from '../core/lowhome';
import { planApartments, planEditOf, tooSmall, sectionVariants, windowPoints, windowSun, evaluateApts, isWest, MOD_W, aptSummary, atFloor, floorParts, UA_INSOL, APT_SIZES, type AptStats, type SecPlan, type AptSize } from '../core/apartments';
import { DEMO, demoRow, demoTree, perThousand } from '../core/demography';
import { COUNTRY_UZ } from '../core/countries-uz';
import { placeCode, noAutoDistrict, NO_AUTO_DISTRICT } from '../core/district';
import { hromadaBox } from './uaaholiui';
import { inToshkentShahar } from '../core/toshkentshahar';
import { inYangiToshkent } from '../core/yangitoshkent';
import { loadGeo, resolve, placeName } from '../chizmadon/location';
import { hududKuzat } from '../core/hudud';
import { schoolVolume } from '../core/mtmrule';
import { SOCIAL, MOD_BW, MTM, mtmGroups, isSocial, socialDemand, plotCapacity, socialPlan, type SocialUse, type Module } from '../core/social';
import { analyze, boundaryPts, svcDef, SERVICES, SERVICES_UA, uaSvcRule, LOW_DENSITY_R, LOW_DENSITY_R_UA, walkNet, type Demand, type Net, type Svc, type SvcResult } from '../core/services';
import type { PoiBundle } from '../context/poi';
import { CITY_CATS, catName, cityCategory, cityOf, stopRadius, stopZone, ZONE_NAME, type CityCat, type StopZone } from '../core/transit';
import { centroid, area, signedArea, obb2 } from '../core/geo';
import { builtInMtm, deriveMemo } from '../core/derive';
import { blockShape, checkBlock, isPodium, jointOpt } from '../core/seysmik';
import { toDxf } from '../core/dxf';
import { toDxfFull } from '../core/dxffull';
import { toIfc } from '../core/ifc';
import { compensation, parseMonitoring, priceSourceText, MONITORING_URL, type CompParams, type CompResult, type DemoBuilding } from '../core/compensation';
import { tepRows, buildingRows, BUILDING_HEAD } from '../core/tep';
import { toXlsx, type Sheet } from '../core/xlsx';
import { reportHtml } from './report';
import { JOBS_NOTE } from '../core/jobs';
import { landscape, SOIL_DEF } from '../core/landscape';
import { MATS, roofParts, hexStr, roofUseOf, baseFloors, shapeOf, roofFloors, roofRise, type Mat, type MatBase, type Roof, type RoofUse } from '../core/roof';
import { ACP_CORES, facadeFire } from '../core/fasadfire';
import { RAIL_TYPES, roofFence, fenceH, exploited, isRail, type RailType, type Rail } from '../core/tomtosiq';
import { ROOF_EDGE, ROOF_OTHER } from '../core/tomust';
import { GREEN_LOAD, greenLoadT } from '../core/tomzona';
import { PV2, k0, pvNeed, withPvMin } from '../core/quyosh';
import { winDef, END_LOOKS, type Win, type Bal } from '../core/facade';
import { blankAt, blankEnds, endStates, type EndState } from '../core/ends';
import { ctxUseOf, nbrsOf, sameNbrs } from '../core/nbrs';
import { nbrSetbacks } from '../core/nbrgap';
import { facadePreview, roofShape, roofCover, COVER_PRESETS, coverLook, useShort, WIN_OPTS, BAL_OPTS, WINPAT_OPTS, BALPAT_OPTS, SHAPE_OPTS, PARAPET_OPTS, SHADE_OPTS, USE_SHORT, shyWord, colIcon } from './facadeui';
import type { Command } from '../core/commands';
import { pushEdge, binoMaydoni } from '../core/tiers';
import { bkQabul, bkTosiq, type BkNatija } from '../core/binokor';   // 24.12: bino Binokorda tahrirlanib qaytadi
import { bkQulf, bkShakl, bkXonadon } from '../core/bkshakl';
import { binokordanmi, binokordanOl, binokorgaYoz, qaytdiMatni, yuborilgani } from './binokorga';
import { dropWing, endIssues, fitEnds } from '../core/fitends';
import { groupRoofs } from '../core/tomguruh';
import { tomKesim, tomYuza } from '../core/tomkesim';
import { isSlant, slantTiers, slantEdge, slantCenter, slantSharedOf, tizmaPlan, type Slant } from '../core/slant';
import { snapMove, snapPush, edgeSize, pushForSize, ringGap, edgeOf } from '../core/snapbld';
import type { Shade } from '../core/doc';
import { hydrology, HAND_BINS, TWI_BINS, type Hydro } from '../core/hydro';
import { UserLayersUI } from './userlayersui';
import { panaMemo } from '../core/panamasofa';
import { parseBoundary, crsLabel, areaFrame, clipOsmToArea, ringAreaM2, BOUNDARY_ACCEPT, type Boundary } from '../core/boundary';
import { CTX_R_MIN, CTX_R_MAX } from '../core/doc';
import { CtxArea, caFromRing, caRing, caHa, caPrice, caSize, caPriceText, type CAShape } from './ctxarea';
import { CTX_FREE_HA, CTX_STEP_HA } from '../core/boundary';
import { featureColor, withOverrides, UL_KINDS, type ULFeature } from '../core/userlayers';
import { openColor, closeColor } from './colorpicker';
import { coverClassifier, surfaceT, heatColor, HEAT_BINS } from '../core/heat';
import { loadBaseMap, type TerrainGrid } from '../context/tiles';
import { LiveBase, liveSize } from '../context/basemap';
import { logoSvg } from './logo';
import { openKsWindow, scopeTarget, type KsWinOpts } from './kswin';
import { narvon, profilKarta, profilQator, eniM } from './profiltanlov';   // 22.12: profil — bitta karta va bitta tanlov
import type { KochaLenta, LentaUy, Quti } from './kochalenta';   // 22.12: kod koʻcha birinchi bosilganda yuklanadi
import type { Amal, Joy, Karta, KochaTugun, Shakl, TugunUy, Yol } from './kochatugun';   // 22.12: koʻcha uchi, chorraha va nuqta kartasi — «Koʻchalar» qadamida yuklanadi
import type { Nuqta } from './sim';
import { burama, torKompas } from './torkompas';
import { takeKs } from '../kochasoz/ksapply';
import { takeSite } from '../core/joysite';
import { ksToProfile } from '../kochasoz/fromMr';
import { blockAptSvg } from '../core/blockapt';
import { cutPlace, along, project, nextCutLabel } from '../core/streetcut';
import { nextSecLabel } from '../core/siluet';
import { PALETTES, palOf, basePrefs, setBasePrefs } from '../context/mapstyle';
import { projectStreetsGeo, CURB_R, CURB_R_RECON } from '../scene/streets3d';
import { openGraphics, downloadIllustrator } from './graphics';
import { norm as normSheet } from './sheets';
import type { AlbumHas, FillKind, FillRes } from '../core/albumpick';   // 11.12: «Yuklab toʻldirish»
import { openChizmadon } from '../chizmadon/ui';
import type { ChInbox } from '../chizmadon/model';
import type { PlanSrc, PlanMap } from '../chizmadon/materials';
import { albomPlans, type AlbomIn } from '../chizmadon/albom';
import { rejaBurchagi } from '../chizmadon/albom/burchak';
import { kskPlan } from '../chizmadon/albom/kskesim';
import { kesimPlan } from '../chizmadon/albom/kesim';
import { AksoNavbat } from '../chizmadon/albom/aksoplan';
import { onKsReady, ksIdle } from '../kochasoz/kssection';
import { aptPicks, houseTypes } from '../core/albumset';
import { aptSheet } from '../core/aptsheet';
import { sheetSvg, sheetLayout, recommendScale, SHEET_DEFAULT, SHEET_KINDS, SCALES, type SheetCtx, type SheetKind, type SheetOpts, type SheetSvc, balanceTable, transportTable } from '../core/sheet';
import { uid, DEFAULT_ORIGIN } from '../core/doc';
import { ContextManager } from '../context/manager';
import { overpass, type ContextBundle } from '../context/load';
import { limitsQuery, parseLimitsOsm, newOnes, limitsFromContext } from '../context/limitsosm';
import { summary, bboxAround } from '../context/osm';
import { isGenplanLayer, gpCovers, gpLabel, GENPLAN_SITE, GP_STREET_LABEL } from '../context/genplan';
import { isKadastrLayer, kdModeOf, kdRing, KADASTR_SITE, KD_YAKKA, KD_KOP, KD_NOTURAR, KD_TURI_COLORS, KD_LAYER_TURI, type KdMode } from '../context/kadastr';
import { gpSiteParts, siteSig, gpSummary } from '../core/gpsite';
import { snapToCorridor, streetFit, type Corridor } from '../core/redline';
import { geocode, bboxKm, type Place } from '../context/geocode';
import { WorldMap, zoomFor } from './worldmap';
import { detectBlock, type Barrier } from '../context/blocks';
import { track } from '../core/stats';
import { authRequired } from '../account/config';
import { needsLogin, ensureLogin } from '../account/gate';
import { check as checkAuth, current as currentUser, onAuth, logout } from '../account/session';
import { loginDialog } from '../account/login';
import { isLinkOwner, setExportArea, setExportProject } from '../core/wm';
import { buyDialog } from '../account/buy';
// 23.12: savollarga «Yordamchi» javob beradi (13.11 dagi «Maslahatchi» yadrosi, faqat oʻqiydi) — agent/*, server/src/agent.js
import { AgentPanel } from '../agent/panel';
import { agentConfig, agentApi } from '../agent/api';
import { namunaApi } from '../agent/namuna';   // prototipda server oʻrniga sahifaning Claude ulanishi
import { mrTools, type MrHost } from '../agent/tools-mr';
import { BuyruqPanel } from '../agent/buyruq/panel';   // 22.12: buyruq satri
import type { AmalX, Qulf } from '../agent/buyruq/tur';
import { Dvigatel } from '../agent/buyruq/dvigatel';
import { eskizgaQoy, eskizJoyi, ulash } from '../agent/buyruq/qabul';
import { Kontur, binoShakl, shakl } from '../agent/buyruq/kontur';   // 22.12: obyektni bosib turib buyruq berish
import { Ushla } from '../agent/buyruq/ushla';
import type { Manba, Ushlangan } from '../agent/buyruq/nima';
import type { Ishora, ObyektQuti } from '../agent/buyruq/quti';
import { quote as quoteApi } from '../account/session';
import { pgaToBall, SEIS_HINT, SCALE_TXT } from '../core/seismichint';
import { suggestBall } from '../core/seismicgrid';
import { eskizMenu, paintEskizBtn } from './eskizui';
import { EskizCards } from './eskizcards';
import { openBase, switchEskiz } from '../core/eskiz';
import type { EskizKpi } from '../core/doc';
import { VARIANT_FREE, coinsDialog, useHeavy, useCtxArea, siteGate, siteOk, PAID_STEP_FROM, priceTag, itemTag, onPrices, autoPayOn, autoPayOff } from '../account/pay';

/** yer sathi xaritasi legendasi (Qatlamlar paneli va varaq) */
type MapInfo = { title: string; bins: { color: number; label: string }[]; stats: string[]; note: string };
type ToolMode = 'select' | 'hand' | 'measure' | 'section' | 'pipette';
const TOOLS: [ToolMode, string, string][] = [
  ['select', 'Tanlash (V)', '<path d="M5 3l14 8-6 2-3 6z"/>'],
  ['hand', 'Qoʻl — surish (H)', '<path d="M8 11V5.5a1.5 1.5 0 0 1 3 0V11M11 10V4.5a1.5 1.5 0 0 1 3 0V11M14 10.5V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3.6 14a1.6 1.6 0 0 1 2.6-1.8L8 14"/>'],
  ['measure', 'Chizgʻich (M)', '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>'],
  ['section', 'Kesim (S)', '<path d="M3 12h18" stroke-dasharray="3 2"/><path d="M6 12V6h12v6M6 12v6h12v-6" opacity=".45"/>'],
  ['pipette', 'Pipetka — uslubni nusxalash (I)', '<path d="M14 4l6 6-2 2-6-6zM12 8l-7 7v4h4l7-7"/>'],
];
const TYPO_SHORT: Record<string, string> = { pogona: 'Pogʻonali perimetr', taroq: 'Taroq', ochiq: 'Ochiq kvartal', uklaster: 'Klaster (U guruhlar)', siniq: 'Siniq lamel', avto: 'Avto (UMN)', yakka: 'Yakka uylar', taunhaus: 'Taunhauslar', juft: 'Juft uylar', hovli: 'Hovli uylar', klaster: 'Berk koʻcha klasteri', villa: 'Shahar villalari', perimetr: 'Perimetral blok', qatorlar: 'Qatorlar', minora: 'Minoralar', blok_minora: 'Blok + minora', blok_villa: 'Blok + villalar', ofis_plita: 'Ofis plitalari', ofis_minora: 'Ofis minoralari', ofis_hovli: 'Hovlili ofis', meh_plita: 'Mehmonxona korpusi', meh_minora: 'Mehmonxona minorasi', savdo_blok: 'Savdo markazi', savdo_minora: 'Savdo + minora', savdo_qator: 'Savdo qatori', ombor: 'Ombor bloki' };
/** Tipologiya guruhlari (31.10; 14.11 audit «Hajm» doskasi): 3 guruh — past qavatli (1–3 qavat) · koʻp qavatli turar joy (avto shu yerda) · noturar.
 *  Parselga mos kelmaydigan plitkalar koʻrsatilmaydi — guruhda faqat mosi (sanoq «N ta» bilan bir xil). */
const TYPO_GROUPS: [string, Typology[]][] = [['Past qavatli', ['yakka', 'juft', 'taunhaus', 'hovli', 'klaster']], ['Koʻp qavatli turar joy', ['avto', 'perimetr', 'pogona', 'ochiq', 'qatorlar', 'taroq', 'siniq', 'uklaster', 'blok_minora', 'minora', 'villa', 'blok_villa']], ['Noturar', ['ofis_plita', 'ofis_minora', 'ofis_hovli', 'meh_plita', 'meh_minora', 'savdo_blok', 'savdo_minora', 'savdo_qator', 'ombor']]];
const LOW_T: Typology[] = ['yakka', 'juft', 'taunhaus', 'hovli', 'klaster'];
/** 18.11 (T0): generatsiya natijasi imzosi (mahalliy metr, 1 m ga yaxlitlangan halqalar + qavat) — takror variantni aniqlash uchun */
const secSig = (xs: { ring: XY[]; floors: number }[]): string => xs.map(x => `${Math.round(x.floors)}:${x.ring.map(p => `${Math.round(p[0])},${Math.round(p[1])}`).join(';')}`).sort().join('|');
/** 08.12: yer sathi xaritalari — nomi, izohi va qaysi qadamda */
const MAP_NAME: Record<string, string> = { yoq: 'Yoʻq', issiq: 'Yuza qizishi', hand: 'Suv bosish xavfi (HAND)', twi: 'Namlik (TWI)', kor: 'Koʻrinish — loyiha', kor0: 'Koʻrinish — hozir' };
const MAP_NOTE: Record<string, string> = { yoq: 'xaritani olib tashlash', issiq: 'taxmin: qoplama + soya, 15 iyul 11–17', hand: 'drenajdan balandlik, relyef boʻyicha', twi: 'suv yigʻiladigan pastliklar', kor: 'har nuqtadan 100 m atrofga koʻrinadigan maydon', kor0: 'oʻsha nuqtalar, faqat mavjud binolar' };
const MAP_STEP: Record<string, string> = { yoq: '', issiq: 'quyosh', hand: 'muhandis', twi: 'muhandis', kor: 'xizmat', kor0: 'xizmat' };
const ICON = {
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>',
  share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.3 10.8 7.4-4.3M8.3 13.2l7.4 4.3"/>',
  undo: '<path d="M9 7 4 12l5 5"/><path d="M4 12h11a5 5 0 0 1 0 10h-2"/>',
  redo: '<path d="m15 7 5 5-5 5"/><path d="M20 12H9a5 5 0 0 0 0 10h2"/>',
  back: '<path d="M15 6 9 12l6 6"/>',
  map: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18Z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  layers: '<path d="M4 18h16"/><path d="M4 12h16"/><path d="M4 6h16"/><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="7" cy="18" r="1.6"/>',
};

/** Koʻchalar qadami: toʻr belgisi va tekshiruv natijasi (Editor.kamchilik) */
const TOR_IC = '<path d="M9 4v16M15 4v16M4 9h16M4 15h16"/>';
type KochaUchi = { sid: string; end: 'a' | 'b'; p: XY; q: XY };
interface Kamchilik { uch: KochaUchi[]; ula: KochaUchi[]; berk: StNode[]; uzun: StNode[]; ochiq: XY[]; qab: string[] }
const QAYCHI = '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.7 8.3L20 16M8.7 15.7L20 8"/>';
const DL = '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', EYE = '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6"/>', SUN = '<path d="M8.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>', WALK = '<path d="M11.5 4.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0M10 21l2.2-6.2 2.8 2.7V21M8.5 11.5L12 8.5l2.8 2 2.7 1M12 8.5l-1.8 6.3"/>';
/** 10.12: generatsiya izohlari sarlavhasi — birinchi izoh qavsgacha (meʼyor havolasisiz), qolganlari soni bilan */
function genHead(ns: string[]): string {
  const f = ns.find(n => n.startsWith('Meʼyorga moslash')) ?? ns[0];
  let a = f.replace(/\s*\([^()]*\)/g, '').replace(/[.:;,\s]+$/, '');
  if (a.length > 90) a = a.slice(0, 88).replace(/\s+\S*$/, '') + '…';
  return ns.length > 1 ? `${a} · ${tf('yana ${n} ta', { n: ns.length - 1 })}` : a;
}
/** 31.10 (A variant): qadam izohi — birinchi gap koʻrinadi, qolgani «Batafsil» ostida (matn oʻzgarmagan) */
function leadEl(t: string): HTMLElement {
  const m = /^(.{24,}?[.:;])\s+(.+)$/s.exec(t);
  if (!m) return h('p', { class: 'sp-lead' }, t);
  const d = h('details', { class: 'sp-lead' }, h('summary', {}, m[1], h('span', { class: 'sp-more' }, tr('Batafsil'))), h('p', {}, m[2]));
  return d;
}
const chev = () => { const s = svgIcon('<path d="M9 6l6 6-6 6"/>'); s.classList.add('chev'); return s; };
/** 02.11: albom va varaqlarda sukut boʻyicha xizmat radiusi tahlillari */
export const SVC_ON: Svc[] = ['mtm', 'maktab', 'poliklinika', 'bekat'];
const rTxt = (r: SvcResult) => r.rMin !== r.rMax ? `${r.rMin}–${r.rMax} m` : `${r.r} m`;
const STATUS_TXT: Record<Result['status'], string> = { pass: 'mos', fail: 'mos emas', review: 'koʻrib chiqish', na: 'baholanmadi' };

/** Varaq SVG idan xarita qismi (hoshiya 10 mm, oʻng ustunsiz) — Chizmadon «Xarita oynasi» uchun */
function mapOnly(svg: string, scale: number, focus?: [number, number, number, number]): { svg: string; vb: [number, number, number, number]; w: number; h: number; scale: number; contain?: boolean } | null {
  const m = /<svg[^>]*\swidth="([\d.]+)mm"[^>]*\sheight="([\d.]+)mm"[^>]*>/.exec(svg); if (!m) return null;
  const W = Number(m[1]), H = Number(m[2]), inner = svg.slice(svg.indexOf(m[0]) + m[0].length).replace(/<\/svg>\s*$/, '');
  // 18.12 (albom tekshiruvi: rejalar 1:20 000, hudud ramkaning ~10 %): butun A3 varaq emas, chizma mazmuni katakka sigʻdiriladi (contain) —
  // aks holda varaq masshtabi (1:10 000) va katak masshtabi ikki marta yirik standartga yaxlitlanardi. Atrof katakning qolgan qismida koʻrinadi.
  if (focus && focus[2] > 1 && focus[3] > 1) { const p = 0.04 * Math.max(focus[2], focus[3]); return { svg: inner, vb: [focus[0] - p, focus[1] - p, focus[2] + 2 * p, focus[3] + 2 * p], w: W - 20, h: H - 20, scale, contain: true }; }
  return { svg: inner, vb: [10, 10, W - 20, H - 20], w: W - 20, h: H - 20, scale };
}

/** Loyiha nomi hali sukutdagi «Yangi loyiha» / «New project» (raqam bilan ham) — joy tanlanganda «joy, sana» ga almashadi */
export const isDefaultName = (n: string): boolean => { const t = n.trim(); return !t || [tr('Yangi loyiha'), 'Yangi loyiha', 'New project', 'Новый проект'].some(d => t === d || (t.startsWith(`${d} `) && /^\d+$/.test(t.slice(d.length + 1)))); };

/** 20.11: Chizmadon hisobni kutayotgan muharrirlar (takroriy chaqiruv qayta kutmasin) */
const incomingWait = new WeakSet<object>();
/** Binoning oq chizmada koʻrinmaydigan koʻrinishi: material, rang, deraza, balkon */
const koringani = (b?: Project['buildings'][number]): string => [b?.mat, b?.col, b?.win, b?.bal].join('|');
const koringanFarq = (a: Project, b: Project): boolean => { const eski = new Map(a.buildings.map(x => [x.id, koringani(x)])); return b.buildings.some(x => koringani(x) !== (eski.get(x.id) ?? koringani())); };
/** 17.12: hujjat faqat albom (chizmadon) saqlanishi bilan oʻzgargan boʻlsa — akso rasmi qayta olinmaydi (aks holda navbat tugamasdi) */
const sameModel = (a: Project, b: Project): boolean => a === b || (Object.keys({ ...a, ...b }) as (keyof Project)[]).every(k => k === 'chizmadon' || k === 'updated' || a[k] === b[k]);
/** 05.12: saqlangan insolyatsiya natijasi (IndexedDB, loyiha boʻyicha) */
type InsolSaved = { sig: string; date: string; cell: number; pts: number[]; hours: number[]; stats: { mean: number; ge2: number; ge3: number; bins: number[]; n: number; date: string }; rule: Result | null };
/** uchastka va binolar izi — insolyatsiya natijasi shu loyiha holatiga tegishlimi (FNV-1a) */
function insolSig(d: Project): string {
  const t = JSON.stringify([d.site?.rings ?? null, d.buildings.map(b => [b.footprint, b.floors, b.z0 ?? 0, b.tiers ?? null]), d.removed ?? []]);
  let x = 0x811c9dc5; for (let i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 0x01000193); }
  return (x >>> 0).toString(36) + ':' + t.length;
}

/** Render belgisi (kamera ustida uchqun) */
const REN_IC = '<path d="M4 9h3l2-3h6l2 3h3v10H4zM12 11a3 3 0 1 0 0 6a3 3 0 1 0 0-6M19 3l.6 1.4L21 5l-1.4.6L19 7l-.6-1.4L17 5l1.4-.6z"/>';
/** 11.12: «Mavjud koʻchalar» kartasining bitta qatori — bir nomli OSM yoʻllari birlashtiriladi */
type MkRow = { key: number; ids: number[]; name: string; cls: string; len: number; lines: XY[][]; st: 'keep' | 'del' | null; grp?: 'foot' | 'service' };
const MK_FOOT = /^(footway|path|pedestrian|steps|cycleway|track|bridleway|corridor)$/;

export class Editor {
  readonly store: Store;
  private scene!: Scene3D;
  private saver!: AutoSaver;
  private cloud!: CloudSync;
  private localSave: 'saved' | 'pending' | 'error' = 'saved';
  private compute = new Compute();
  private last: Computed | null = null;
  /** 23.12 (egasi): telefonda alohida ekran — koʻrish, tekshirish, javob berish (ui/telefon) */
  private telmi = qurilma() === 'telefon';
  private telefon: Telefon | null = null;
  /** 23.12: planshetda shu muharrir boshqacha joylashadi, qalam chizadi (ui/planshet) */
  private readonly plami = qurilma() === 'planshet';
  private planshet: Planshet | null = null;
  private step: StepDef;
  private tool: Tool | null = null;
  /** 09.12: atrof hududi — toʻrtburchak / doira (ui/ctxarea.ts); careaEdit — atrof yuklangach hududni oʻzgartirish rejimi */
  private carea!: CtxArea;
  private careaEdit = false;
  private sel: string | null = null;
  private floors = 9;
  private nonRes = 1;
  private root: HTMLElement;
  private el: Record<string, HTMLElement> = {};
  private off: (() => void)[] = [];
  private ctxMgr = new ContextManager();
  private ctx: { busy: boolean; msg: string; frac: number; err: string } = { busy: false, msg: '', frac: 0, err: '' };
  private search: { q: string; busy: boolean; res: Place[]; err: string; pending: Place | null } = { q: '', busy: false, res: [], err: '', pending: null };
  private prevDoc: Project;
  /** kvartal chegarasi: mayda — barcha koʻchalar (mahalla ichidagi servis yoʻllari ham), yirik — faqat asosiy koʻchalar */
  private blockMode: 'mayda' | 'yirik' = 'mayda';
  private profile = 'mahalla-15';
  private selStreet: string | null = null;
  private selBlock: number | null = null;
  private planCache: { doc: Project; plan: PlanGeo } | null = null;
  /** «Mening qatlamlarim»: import qilingan binolar, chegaralar, yer, chiziqlar */
  private ul!: UserLayersUI;
  private pana = panaMemo();   // 22.12: uydan panagacha masofa (КМУ № 138, п. 5)

  constructor(host: HTMLElement, doc: Project, private onExit: () => void) {
    doc = openBase(doc);   // 09.12: eskizlar — loyiha asosiy eskizda ochiladi
    setCite(projNorm(doc));   // 19.12: Ukraina toʻplamida Oʻzbekiston hujjatiga havola chiqmaydi
    this.store = new Store(doc); this.prevDoc = doc; this.store.tosildi = () => toast(tr('Bino qulflangan: oʻlchami, shakli va qavatlari oʻzgarmaydi. Oʻzgartirish uchun qulfni oching.'));
    this.syncSeismic();   // 14.11: xorijiy loyihada seysmiklik sukuti — 6
    this.step = STEPS.find(s => s.id === (doc.site ? 'hajm' : 'uchastka'))!;
    // kirish talab qilinsa: sessiya aniqlanguncha 3-qadamdan keyingisi ochilmaydi (Uchastka koʻrsatiladi)
    if (needsLogin(this.step.id)) { const want = this.step; this.step = STEPS.find(s => s.id === 'uchastka')!; void checkAuth().then(m => { if (m && this.step.id === 'uchastka') this.go(want); }); }
    track(`mr/step/${this.step.id}`, true);   // boshlangʻich qadam ham voronkaga (egasi paneli)
    this.root = this.build(); if (this.telmi) this.root.classList.add('tel-ekran'); if (this.plami) this.root.classList.add('plan-ekran');
    host.replaceChildren(this.root);
    this.scene = new Scene3D(this.el.scene); this.scene.pvStep = this.step.id === 'hajm'; this.scene.padsOn = this.step.id === 'muhandis';
    this.carea = new CtxArea(this.scene, this.el.scene, () => this.store.doc.origin, { live: () => this.careaLive(), done: () => this.renderPanel() });
    // tungi rejimda sahna foni: html[data-theme] boʻyicha (tema tugmasi ham, tashqi oʻrnatish ham)
    { const de = document.documentElement, sync = () => { const dk = de.dataset.theme === 'dark'; this.scene.setDark(dk); if (dk !== this.night) { this.night = dk; this.nightPick = null; this.syncFade(); } }; sync();
      const mo = new MutationObserver(sync); mo.observe(de, { attributes: true, attributeFilter: ['data-theme'] }); this.off.push(() => mo.disconnect()); }
    try { if (localStorage.getItem('mr-paper') !== '0') this.el.scene.setAttribute('data-paper', ''); } catch { this.el.scene.setAttribute('data-paper', ''); }
    this.scene.onLabels = () => this.renderLblBar();
    try { if (localStorage.getItem('mr-detail') === '0') this.scene.detail = false; } catch { /* */ }
    try { const v = JSON.parse(localStorage.getItem('mr-limhide') ?? '[]'); if (Array.isArray(v) && v.length) this.scene.setLimitHidden(v); } catch { /* */ }
    try { if (localStorage.getItem('mr-lite') === 'toliq') this.scene.lite = 'toliq'; } catch { /* */ }
    // 18.11 (T3): «Toʻliq» rejimida kamera harakatida kadrlar sekin (≤ 18 kadr/s) — bir marta «Sodda»ga oʻtiladi va aytiladi
    this.scene.onSlow = () => { (this.root?.querySelector('#liteSeg [data-lite=sodda]') as HTMLButtonElement | null)?.click(); toast(tr('Sahna sekin ishlayapti — «Sodda» rejim yoqildi (uzoqdagi derazalar va daraxt tanalari yashirindi). «Toʻliq» ga qaytish mumkin.')); };
    this.safeSceneUpdate(doc); this.scene.frameDoc(doc);
    this.ul = new UserLayersUI({ store: this.store, scene: this.scene, run: fn => this.run(fn), refresh: () => this.refreshPop(), bundle: () => (this.store.doc.context.loaded ? this.ctxMgr.current : null), redrawContext: () => { if (this.store.doc.context.loaded) this.showContext(this.ctxMgr.current); }, loaded: () => { if (this.normSet() === 'UA') this.renderKpi(); } });
    this.ul.sync(doc);
    this.saver = autosave(fn => this.store.subscribe(c => fn(c.doc)), s => { this.localSave = s; this.paintSave(); });
    // bulut (14.11): faqat «Bulutga koʻchirish» qilingan loyihalar; brauzerdagi nusxa asosiy boʻlib qoladi
    this.cloud = cloudSync(doc.id, () => { this.paintSave(); if (this.cloud?.state === 'conflict') void this.onConflict(); }, {
      makeCopy: async d => { await putProject({ ...d, id: uid('p_'), name: `${d.name} (${tr('shu qurilmadagi nusxa')})` }); },
    });
    this.off.push(this.store.subscribe(c => this.cloud.push(c.doc)));
    // 3b-1: xizmatlarda (Joyshunos, Koʻchasoz…) qilingan, bulutga yetmagan oʻzgarish — hujjat bilan yuboriladi
    void svcDirty(doc.id).then(d => { if (d) this.cloud.push(this.store.doc); });
    this.el.save.addEventListener('click', () => { if (this.cloud.state === 'conflict') void this.onConflict(); });
    void this.checkNewer(doc);
    this.off.push(this.store.subscribe(c => this.onChange(c.doc)));
    this.bindScene(); this.bindKeys();
    this.scene.onZoomOutLimit = () => { if (!this.telmi && !this.world.open && !document.querySelector('.gx')) void this.openWorld(); };
    { let raf = 0; const oyna = (): void => { if (raf || this.step.id !== 'kocha') return; raf = requestAnimationFrame(() => { raf = 0; this.lentaSync(); this.tugunSync(); }); }; window.addEventListener('resize', oyna); this.off.push(() => window.removeEventListener('resize', oyna)); }
    // bino asboblari kameraga emas, atrofidagi qatorlarga bogʻlangan: oyna, panel yoki koʻrsatkichlar oʻlchami oʻzgarsa — joyi yangilanadi
    if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(() => this.joyBTools()); for (const q of [this.el.scene, this.el.panel, ...['.tb', '.kpibar'].map(x => this.root.querySelector(x))]) if (q) ro.observe(q); this.off.push(() => ro.disconnect()); }
    { let raf = 0; this.scene.onView = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; this.followBase(); this.careaFollow(); this.telefon?.kuzat(); this.planshet?.kuzat(); this.lenta?.kuzat(); this.tugun?.kuzat(); this.kontur?.yangila(); this.quti?.kuzat(); this.ishora?.kuzat(); }); }; }
    this.renderAll(); this.recompute();
    this.consumeKs();   // 05.12: Koʻchasozda (loyiha ichidan) tahrirlangan koʻcha profillari
    // 18.12 (jamoa 1-bosqich): bildirishnomadan kelgan boʻlsa — mavzu; buyurtmachi havolasi (review) — izoh paneli darhol ochiq
    const mavzu = takeFocus(doc.id); if (mavzu && !this.telmi) { this.openTeam('c'); this.team?.focus(mavzu); }
    void this.telefonOch(mavzu); void this.planshetOch();
    void getVia(doc.id).then(v => { if (v?.token && v.mode === 'review' && !this.team?.isOpen && !this.telmi) this.openTeam('c'); }).catch(() => undefined);
    this.consumeJoySite();   // 05.12 (sinov 11): Joyshunosda chizilgan uchastka
    // Faylni joylashtirish uchun tarmoqdan atrof kelishini kutmaymiz.
    if (doc.topo) void this.syncTopo();
    void dwgReady().then(enabled => {
      if (!enabled || this.tugadi) return;
      this.dwgEnabled = true;
      // Butun panelni yangilash joy qidiruviga yozilayotgan matnni yoʻqotishi mumkin.
      this.root.querySelector('#topoBox, #topoWaiting')?.replaceWith(this.topoBlock());
    });
    void this.ensureContext();   // yuklanmagan boʻlsa — fon xaritasi
    { const t = window.setTimeout(() => void this.qutiYukla().then(() => this.ishoraKor()).catch(() => { this.qutiK = null; }), 4000); this.off.push(() => clearTimeout(t)); }   // obyekt oynasi kodi boʻsh vaqtda yuklanadi: birinchi bosib turishda kutilmasin
    void this.restoreInsol();   // 05.12 (qayta sinov N8): oxirgi insolyatsiya natijasi — sahifa yangilansa yoʻqolmaydi
    // 18-band: boshqa xizmatdan «← Master reja» bilan qaytildi — oʻsha qadam va kamera
    const back = consumeMrBack(doc.id);
    if (back) {
      this.framedCtx = true;
      const st = STEPS.find(x => x.id === back.step); if (st && st.id !== this.step.id) this.go(st);
      if (back.cam) try { this.scene.setCamera(back.cam as Parameters<Scene3D['setCamera']>[0]); this.el.seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === this.scene.view))); } catch { /* */ }   // 24.12: tepadagi «Reja, Aksonometriya, Perspektiva» ham qaytgan koʻrinishni koʻrsatsin
    }
    // 24.12: Binokorda tahrirlangan bino. Ilovada Master reja oʻz oynasida ochiq turadi va brauzerda «Orqaga» sahifani xotiradan qaytarishi mumkin — natija oʻshanda ham olinadi
    this.consumeBk(); { const st = (e: StorageEvent) => { if (binokordanmi(e, this.store.doc.id)) this.consumeBk(); }; addEventListener('storage', st); addEventListener('pageshow', this.consumeBk); document.addEventListener('visibilitychange', this.consumeBk); this.off.push(() => { removeEventListener('storage', st); removeEventListener('pageshow', this.consumeBk); document.removeEventListener('visibilitychange', this.consumeBk); }); }
    const keep = () => saveMrReturn({ id: this.store.doc.id, name: this.store.doc.name, step: this.step.id, cam: this.scene.getCamera(), origin: [this.store.doc.origin[0], this.store.doc.origin[1]], hasSite: !!this.store.doc.site?.rings[0]?.length });
    addEventListener('pagehide', keep); this.off.push(() => removeEventListener('pagehide', keep));
  }

  /** Saqlash holati: brauzer + bulut (cloudui.saveText) */
  private paintSave(): void {
    const { s, t } = saveText(this.localSave, this.cloud?.state ?? 'local');
    this.el.save.dataset.s = s; this.el.saveT.textContent = t; this.el.save.title = t;
    this.el.save.style.cursor = this.cloud?.state === 'conflict' ? 'pointer' : '';
  }
  private conflictOpen = false;
  private async onConflict(): Promise<void> {
    if (this.conflictOpen) return; this.conflictOpen = true;
    try {
      const c = await askConflict(this.store.doc.name);
      if (!c) return;
      await this.saver.flush();
      await this.cloud.resolve(c);
      if (c === 'theirs') location.reload();
      else toast(tr('Bulutga yozildi'));
    } catch (e) { toast((e as Error).message); }
    finally { this.conflictOpen = false; }
  }
  /** 07.12 (qobiq 1b): «Kamera» — koʻrinish tugmalari yonida belgi (avval matnli menyu tugmasi edi); menyu oʻzi oʻzgarmagan */
  private camBtn(): HTMLElement {
    const b = this.popBtn('camPop', tr('Kamera'), () => this.camPop());
    b.classList.add('ib', 'sm', 'camb'); b.classList.remove('btn'); b.replaceChildren(svgIcon(ICON.camera)); b.setAttribute('aria-label', tr('Kamera'));
    return b;
  }
  /** 04.11 (egasi: sahnani yengillashtirish, B): «Sodda» — uzoqdan derazalar va daraxt tanalari oʻchadi, yaqinlashganda qaytadi; «Toʻliq» — doim toʻliq.
   *  07.12 (qobiq 1b): yuqori paneldan «Uslub» menyusiga (id va tugmalar oʻsha) */
  private liteSeg(): HTMLElement {
    let lite0: 'sodda' | 'toliq' = 'sodda'; try { if (localStorage.getItem('mr-lite') === 'toliq') lite0 = 'toliq'; } catch { /* */ }
    const liteSeg = h('div', { class: 'seg sm', role: 'group', id: 'liteSeg', 'aria-label': tr('Sahna tafsiloti'), title: tr('Sodda: uzoqdan derazalar va daraxt tanalari koʻrsatilmaydi (yengil sahna), yaqinlashganda qaytadi. Rasm, albom va eksport doim toʻliq.') },
      ...([['sodda', 'Sodda'], ['toliq', 'Toʻliq']] as const).map(([k, t]) => h('button', { 'data-lite': k, 'aria-pressed': lite0 === k, onclick: () => { this.scene.setLite(k); try { localStorage.setItem('mr-lite', k); } catch { /* */ } liteSeg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.lite === k))); } }, tr(t))));
    return liteSeg;
  }
  private teamBtn(): HTMLElement {
    const b = this.popBtn('teamPop', tr('Jamoa'), () => h('div', { class: 'col menu-col' },
      h('button', { class: 'mi', id: 'shareBtn', onclick: () => { this.closePop(); void this.openShare(); } }, h('b', {}, tr('Ulashish'))),
      h('button', { class: 'mi', id: 'teamBtn', onclick: () => { this.closePop(); this.openTeam(); } }, h('b', {}, tr('Izohlar va dahalar')))));
    // 07.12 (qobiq 1b, I1): yorliqli tugma «Ulashish» — menyusi avvalgidek (Ulashish · Izohlar va dahalar)
    b.classList.add('teamb'); b.replaceChildren(svgIcon(ICON.share), h('span', {}, tr('Ulashish'))); b.setAttribute('aria-label', tr('Jamoa'));
    return b;
  }
  private team: TeamPanel | null = null;
  /** 18.12: bildirishnomalar qoʻngʻiroqchasi (hisobga kirilgan boʻlsa) */
  private inboxEl(): HTMLElement {
    const ib = inboxButton({ docId: () => this.store.doc.id, focus: cid => { this.openTeam('c'); this.team?.focus(cid); } });
    this.off.push(() => ib.dispose());
    return ib.el;
  }
  /** 09.12: qadam sarlavhasi ostidagi «Masʼul · holat» (Jamoa → «Qadamlar» maʼlumoti) */
  private owners = stepStrip({ docId: () => this.store.doc.id, openSteps: () => this.openTeam('q') });
  /** «Jamoa» paneli (izohlar, dahalar, qadamlar): ochiq boʻlsa — yopadi; boʻlim berilsa — oʻsha boʻlim ochiladi */
  private openTeam(tab?: TeamTab): void {
    this.team ??= teamPanel({
      doc: () => this.store.doc, scene: this.el.scene, step: () => STEPS.indexOf(this.step) + 1,
      pick: (x, y) => this.scene.pick(x, y),
      toScreen: (x, y) => this.scene.toScreen(x, y, this.scene.H(x, y)),
      openShare: () => void this.openShare(),
      changed: () => this.owners.refresh(),
    });
    if (tab) this.team.open(tab); else if (this.team.isOpen) this.team.close(); else this.team.open();
  }
  /** «Ulashish» oynasi; loyiha shu yerda bulutga koʻchirilsa — sinxron qayta ulanadi; aʼzo chiqib ketsa — loyihalar sahifasiga */
  private async openShare(): Promise<void> {
    await this.saver.flush();
    const r = await shareDialog({ id: this.store.doc.id, name: this.store.doc.name }, () => { void this.cloud.relink().then(() => this.paintSave()); });
    void this.cloud.relink().then(() => this.paintSave());
    if (r === 'left') this.onExit();
  }
  /** Ochilganda: bulutda yangiroq versiya boʻlsa — ochishni taklif qiladi */
  private async checkNewer(doc: Project): Promise<void> {
    try {
      const l = await getLink(doc.id); if (!l) return;
      const r = await cloudInfo(doc.id);
      if (r.project.version > l.version && await askNewer(doc.name)) { await cloudDownload(doc.id); location.reload(); }
    } catch { /* internet yoʻq — keyinroq sinxron */ }
  }

  /** Telefon ekranini ochish; «Toʻliq koʻrinish» tanlangan telefonda — qaytish tugmasi */
  private async telefonOch(mavzu: number | null = null): Promise<void> {
    if (!this.telmi) {
      if (toliqmi() && matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) < 600) this.el.stage.append(h('button', { class: 'tel-qayt', id: 'telQayt', onclick: (e: Event) => { (e.currentTarget as HTMLElement).remove(); toliqTanla(false); this.telmi = true; this.root.classList.add('tel-ekran'); void this.telefonOch(); } }, tr('Telefon koʻrinishi')));
      return;
    }
    const { telefon } = await import('./telefon/telefon'); if (this.tugadi || !this.telmi || this.telefon) return;
    this.closePop(); this.scene.select(null); this.sel = null;
    const ib = inboxButton({ docId: () => this.store.doc.id, focus: cid => this.telefon?.mavzu(cid) });
    this.telefon = telefon({
      stage: this.el.stage, scene: this.scene, inbox: ib.el, yordamchi: this.yordamchiTel(), doc: () => this.store.doc, last: () => this.last, rules: () => (this.last ? this.allRules(true) : []), step: () => STEPS.indexOf(this.step) + 1,
      hisob: d => this.compute.run(d), sahna: d => this.safeSceneUpdate(d), ulashish: () => this.openShare(), chiqish: () => this.onExit(), saqlash: () => this.el.saveT.textContent ?? '', albom: () => this.openCh(),
      mijozga: () => this.mijozgaOch(), qatlamlar: () => { if (qatlamBor(this.store.doc)) void this.openQatlamlar(); },
      hisobOyna: () => openSettings('hisob', this.setOpts()),
      toliq: () => { toliqTanla(true); this.telmi = false; this.telefon?.dispose(); this.telefon = null; ib.dispose(); this.root.classList.remove('tel-ekran'); this.scene.frameDoc(this.store.doc); this.renderAll(); void this.telefonOch(); },
    });
    if (mavzu) this.telefon.mavzu(mavzu);
  }
  /** Planshet: muharrirning oʻzi, faqat joylashuvi va qalam boshqacha. «Toʻliq koʻrinish» — sahifa qayta ochiladi */
  private async planshetOch(): Promise<void> {
    const almash = async (b: boolean): Promise<void> => { await this.saver.flush(); toliqTanla(b); location.reload(); };
    if (!this.plami) {
      if (toliqmi() && matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) >= 600) this.el.stage.append(h('button', { class: 'tel-qayt', id: 'plQayt', onclick: () => void almash(false) }, tr('Planshet koʻrinishi')));
      return;
    }
    const { planshet } = await import('./planshet/planshet'); if (this.tugadi || this.planshet) return;
    const { rail, scene, stage, seg, name, save } = this.el, B = (id: string) => this.store.doc.buildings.find(b => b.id === id);
    this.planshet = planshet({
      root: this.root, stage, host: scene, rail, seg, name, save, scene: this.scene, top: this.root.querySelector<HTMLElement>('.top')!,
      doc: () => this.store.doc, last: () => this.last,
      zichlik: () => this.last ? abroadRules(this.last.results.filter(r => r.id === 'housing-82'), this.normSet(), this.store.doc.settings.normOn)[0]?.status : undefined,
      mosEmas: () => { try { return this.last ? this.allRules(true).filter(r => r.status === 'fail').length : 0; } catch { return 0; } },
      qadam: () => this.step.id, qadamga: id => { const s = STEPS.find(x => x.id === id); if (s) this.go(s); }, panelOchiq: () => this.panelOpen || !!this.inspOn(),
      tanlangan: () => (this.inspOn() && !this.sahna && B(this.sel!)) || null,
      qavat: (id, n, key) => { const b = B(id); if (b) this.run(() => this.store.dispatch({ type: 'updateBuilding', id, patch: { floors: n, nonRes: Math.min(b.nonRes, n) } }, key)); },
      bekor: () => { this.lenta?.hozir(); this.store.undo(); }, bekormi: () => this.store.canUndo,
      band: (x, y) => !!this.tool || this.mode !== 'select' || !!this.sframe || this.sahna || this.world.open || !!this.handleAt(x, y) || (!!this.sel && this.scene.pickBuilding(x, y) === this.sel),
      kocha: o => { const fr = frame(this.store.doc.origin), a = o.map((p, i) => (i === 0 || i === o.length - 1 ? this.snapStreet(p) : p)); this.scene.setSnapMark(null);
        this.run(() => { this.store.dispatch({ type: 'addStreet', axis: a.map(fr.toGeo), profile: this.profile }); const y = this.store.doc.streets[this.store.doc.streets.length - 1]; if (y) this.pickStreet(y.id); }); },
      chegara: r => { const fr = frame(this.store.doc.origin); void this.putSite([r.map(fr.toGeo)], () => this.scene.frameDoc(this.store.doc)); },
      izoh: p => { this.openTeam('c'); this.team?.yangi(p); }, izohlar: () => this.openTeam(),
      meyorlar: () => this.el.kpi.querySelector<HTMLElement>('#kMore')?.click(),
      raqamlar: () => { const b = !this.root.classList.contains('pl-kpi'); this.root.classList.toggle('pl-kpi', b); this.kpiAll = b; this.renderKpi(); },
      chiqish: () => this.onExit(), toliq: () => void almash(true),
    });
  }
  private tugadi = false;

  dispose(): void { this.tugadi = true; this.telefon?.dispose(); this.telefon = null; this.planshet?.dispose(); this.planshet = null; this.buyruq?.dispose(); this.quti?.dispose(); this.ishora?.yop(); this.kontur?.el.remove(); this.buyruqD?.dispose(); this.windLiveOff(); this.team?.dispose(); this.owners.dispose(); clearTimeout(this.chkTimer); this.chkW?.terminate(); document.getElementById('agTip')?.remove(); this.world.dispose(); this.saver.flush(); this.saver.dispose();
    { const c = this.cloud; void c.flush().catch(() => {}).finally(() => c.dispose()); } this.off.forEach(f => f()); this.ul.dispose(); this.scene.dispose(); }

  /* ---------- qobiq ---------- */
  private build(): HTMLElement {
    const doc = this.store.doc;
    const name = h('input', { class: 'pname', value: doc.name, 'aria-label': 'Loyiha nomi', maxlength: 120 }) as HTMLInputElement;
    name.addEventListener('change', () => this.run(() => this.store.dispatch({ type: 'rename', name: name.value }), () => { name.value = this.store.doc.name; }));
    name.addEventListener('keydown', e => { if (e.key === 'Enter') name.blur(); });
    const ib = (id: string, title: string, icon: string, fn: () => void, cls = 'ib') => { const b = h('button', { class: cls, id, title, 'aria-label': title, onclick: fn }); b.append(svgIcon(icon)); return b; };
    const saveT = h('span', {}, tr('saqlandi'));
    const save = h('span', { class: 'save', 'data-s': 'saved', role: 'status' }, h('i'), saveT);
    const seg = h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Koʻrinish') },
      ...([['plan', 'Reja'], ['axo', 'Akso'], ['persp', 'Persp']] as [ViewMode, string][]).map(([k, t]) => h('button', { 'data-view': k, 'aria-pressed': k === 'plan', onclick: () => this.setView(k) }, tr(t))));
    // til: 10 til, menyu (butun interfeys qayta chiziladi)
    const lang = langMenu(l => { void this.setLang(l); });
    const theme = ib('themeBtn', isDark() ? 'Yorugʻ rejim' : 'Tungi rejim', isDark() ? ICON.sun : ICON.moon, () => toggleTheme(), 'ib sm');
    this.off.push(onTheme(() => { theme.replaceChildren(svgIcon(isDark() ? ICON.sun : ICON.moon)); theme.title = theme.ariaLabel = isDark() ? 'Yorugʻ rejim' : 'Tungi rejim'; }));
    // 07.12 (qobiq 1b, I1 — egasi tasdiqlagan): yuqori panel 15 → 8 — logo · Master reja ▾ (+ xizmat tablari) · loyiha nomi · saqlandi |
    // Reja · Akso · Persp (+ Kamera) | Yordamchi · Taqdimot · Ulashish · hisob · ⋯. Hech bir id va funksiya olib tashlanmagan:
    // «Loyihalar» (#back), til va tema — «⋯» menyusida; «Sodda / Toʻliq» (#liteSeg) va «Dunyo» (#worldBtn) — sahnadagi «Uslub» menyusida.
    const top = h('div', { class: 'top glassbar' },
      h('a', { class: 'brand', href: '../index.html', title: 'Archemistry Lab portali' }, logoSvg(18), 'Archemistry Lab'),
      this.svcBtn(), this.svcTabsEl(),
      name, this.eskizBtn(), save,
      h('span', { class: 'spacer' }),
      seg, this.camBtn(),
      h('span', { class: 'spacer spacer2' }),
      this.yordamBtn(),
      // 31.10 (A variant, «Tartib»): taqdimot vositalari — bitta menyuda; id lar saqlangan. 07.12: birinchi — sahna (taqdimot) rejimi
      this.popBtn('presPop', tr('Taqdimot'), () => this.presBody()),
      // 01.12 (jamoa ishi): bitta tugma — menyu: «Ulashish» (ui/shareui.ts) va «Izohlar va dahalar» (ui/teamui.ts)
      this.inboxEl(),
      this.teamBtn(),
      this.acctBtn(), this.prefBtn(lang, theme));
    const rail = h('nav', { class: 'rail', 'aria-label': tr('Qadamlar') });
    const panel = h('section', { class: 'panel sp', 'aria-live': 'polite' });
    // 04.11 (beqaror testlar): hisob tugab panel qayta chizilishi yozuv paytida kechiktiriladi — fokus paneldan chiqqanda chiziladi
    panel.addEventListener('focusout', (e: FocusEvent) => { if (this.panelDirty && !(e.relatedTarget instanceof Node && panel.contains(e.relatedTarget))) { this.panelDirty = false; this.renderPanel(); } });
    const kpi = h('div', { class: 'kpibar glassbar', role: 'group', 'aria-label': tr('Koʻrsatkichlar') });
    // asboblar: pastda markazda (7-qoida) — tanlash, qoʻl, chizgʻich, kesim, pipetka, bekor/qaytarish
    const tb = h('div', { class: 'tb glassbar', role: 'toolbar', 'aria-label': tr('Asboblar') });
    const drawer = h('div', { class: 'drawer', hidden: true });
    const lblbar = h('div', { class: 'lblbar', role: 'status' });
    const hint = h('div', { class: 'hint', hidden: true });
    const scene = h('div', { id: 'scene' });
    const badge = h('div', { class: 'ctxbadge', hidden: true, role: 'status' });
    const attr = h('div', { class: 'attr', hidden: true });
    attr.innerHTML = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> hissachilari · Relyef: AWS Terrain Tiles<span class="sat"> · Tasvir: Esri, Maxar, Earthstar Geographics</span><span class="carto" hidden> · Fon: Esri, HERE, Garmin</span><span class="ovt" hidden> · Overture Maps Foundation</span>';
    // tepada oʻngda: xarita (fon va uslub) va tahliliy qatlamlar
    const mapctl = h('div', { class: 'mapctl one' },
      this.popBtn('stylePop', tr('Uslub'), () => this.stylePop(), 'down', ICON.map),
      this.popBtn('layPop', tr('Qatlamlar'), () => this.layPop(), 'down', ICON.layers));
    const ulcard = h('div', { class: 'ulcard glassbar', hidden: true, role: 'dialog', 'aria-label': tr('Qatlam obyekti') });
    const stage = h('div', { class: 'stage' }, scene, this.world.el, rail, panel, hint, drawer, kpi, tb, attr, badge, mapctl, lblbar, ulcard);
    Object.assign(this.el, { name, save, saveT, seg, rail, panel, kpi, tb, drawer, hint, scene, stage, attr, badge, lblbar, ulcard });
    // xizmat tablari: panel chizilgach, oʻlcham / shrift oʻzgarganda sigʻishi qayta oʻlchanadi (til almashsa panel qaytadan quriladi)
    // oraliq (spacer) kuzatiladi: shrift kech yuklansa yoki matn kengaysa panel eni oʻzgarmaydi, oraliq esa torayadi
    if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(() => this.fitTabs()); ro.observe(top); const sp = top.querySelector('.spacer'); if (sp) ro.observe(sp); this.off.push(() => ro.disconnect()); }
    this.renderRejim();
    requestAnimationFrame(() => this.fitTabs());
    if (document.fonts) { void document.fonts.ready.then(() => this.fitTabs()); document.fonts.addEventListener('loadingdone', this.fitTabs); this.off.push(() => document.fonts.removeEventListener('loadingdone', this.fitTabs)); }
    return h('div', { class: 'app' }, top, stage);
  }

  /** Til almashtirish: barcha panellar qayta chiziladi (matnlar i18n dan) */
  private async setLang(l: Lang): Promise<void> {
    await setLang(l);   // yangi til lugʻati yuklanguncha kutiladi
    this.safeSceneUpdate(this.store.doc);   // xaritadagi yozuvlar (canvas) — yangi tilda
    this.paintSave();
    this.closePop(); this.renderAll(); this.renderKpi(); this.renderToolPanel();
  }

  private run(fn: () => void, onErr?: () => void): void {
    try { fn(); } catch (e) { if (e instanceof CommandError) { toast(e.message); onErr?.(); } else throw e; }
  }

  private setView(m: ViewMode): void {
    this.scene.setView(m);
    this.el.seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === m)));
    this.lenta?.qayta();
  }

  /** 11.11 (L1): sahnani qurishda xato boʻlsa ham panel va hisob ishlayversin — loyiha ochiladi, egasiga bitta ogohlantirish */
  private sceneErr = false;
  private safeSceneUpdate(doc: Project): void {
    try { this.scene.update(doc); this.sceneErr = false; }
    catch (e) { console.error('[L1] sahna xatosi', e); if (!this.sceneErr) toast(tr('Sahnada buzuq obyekt oʻtkazib yuborildi — loyiha ochiq, maʼlumotlar saqlangan')); this.sceneErr = true; }
  }
  private onChange(doc: Project): void {
    const p = this.prevDoc; this.prevDoc = doc; setCite(projNorm(doc));
    // faqat varaqlar oʻzgargan boʻlsa (Varaqlar oynasi) — sahna va panel qayta chizilmaydi
    // 02.11: ikkala hujjat kalitlari — kalit butunlay oʻchirilsa ham (masalan, oxirgi cheklov: `limits` yoʻqoladi) oʻzgarish sezilsin
    if (([...new Set([...Object.keys(p), ...Object.keys(doc)])] as (keyof Project)[]).every(k => k === 'sheets' || k === 'sheetStyles' || k === 'updated' || p[k] === doc[k])) return;
    // 14.11: joy yoki meʼyor toʻplami oʻzgarsa — seysmiklik sukuti (xorijda 6); har qanday yoʻl bilan (qidiruv, xarita, API)
    if (p.origin !== doc.origin || p.settings.normSet !== doc.settings.normSet) queueMicrotask(() => this.syncSeismic());
    if (this.windLiveOn) { clearTimeout(this.windLiveT); this.windLiveT = window.setTimeout(() => void this.windLiveRun(), 350); }   // 17.12 jonli shamol
    if (p.origin !== doc.origin) void this.syncDistrict();
    if (p.site !== doc.site || p.keep !== doc.keep || p.removed !== doc.removed || p.ctxUse !== doc.ctxUse || p.nbrs !== doc.nbrs) queueMicrotask(() => this.syncNbrs());   // bekor qilishda ham qayta moslanadi
    // loyiha markazi koʻchdi (uchastka chizilgach, qidiruv, bekor qilish) — kamera va fon yerda joyida qoladi, sahna «sakramaydi»
    if (p.origin !== doc.origin) { const d = frame(p.origin).toLocal(doc.origin); if (Math.hypot(d[0], d[1]) < 60000) this.scene.shiftOrigin(d); }
    if (p.origin !== doc.origin || p.context !== doc.context || p.site !== doc.site || p.removed !== doc.removed || p.roadEdits !== doc.roadEdits || p.removedRoads !== doc.removedRoads || p.gstyle !== doc.gstyle) void this.ensureContext();
    if (this.marked.b.length || this.marked.c.length || this.marked.r.length) { const rm = new Set(doc.removed ?? []), rr = new Set(doc.removedRoads ?? []), keepR = this.marked.r.filter(x => !rr.has(x)); this.setMarked(this.marked.b.filter(id => doc.buildings.some(b => b.id === id)), this.marked.c.filter(id => !rm.has(id)), doc, keepR); }
    if (this.selStreet && !doc.streets.some(x => x.id === this.selStreet)) { this.selStreet = null; this.scene.selectStreet(null); }
    if (this.sel && !doc.buildings.some(b => b.id === this.sel)) this.sel = null;
    if (p.buildings !== doc.buildings && this.apt.stats) this.clearApt();
    (this.el.name as HTMLInputElement).value = doc.name;
    if (p.eskizActive !== doc.eskizActive || p.eskizlar !== doc.eskizlar) { paintEskizBtn(this.el.eskiz, doc); this.eskCards.changed(); }
    // Ichki koʻcha generatori yangi rejadagi kvartalni oʻzi tanlaydi.
    // Shu amalda uni eski rejadan yana izlash tanlovni yoʻqotadi.
    if (this.genDepth === 0 && this.selBlock != null && (p.streetGeometry !== doc.streetGeometry || p.settings.recon !== doc.settings.recon ||
      p.streets !== doc.streets || p.rounds !== doc.rounds || p.profiles !== doc.profiles || p.site !== doc.site)) {
      // Koʻcha yoki radius oʻzgarsa, maydon boʻyicha tartib almashadi. Undo/redo ham shu yoʻldan oʻtadi.
      const prev = p.id === doc.id && p.eskizActive === doc.eskizActive ? computePlan(p).blocks[this.selBlock] : undefined;
      const next = prev ? this.plan().blocks.findIndex(b => prev.parcelId ? b.parcelId === prev.parcelId :
        !b.parcelId && (prev.labelId ? b.labelId === prev.labelId : pointIn(prev.centroid, b.rings))) : -1;
      this.selBlock = next < 0 ? null : next;
    }
    this.scene.setSelection(this.sel, this.selBlock); this.safeSceneUpdate(doc);
    if (p.userLayers !== doc.userLayers || p.origin !== doc.origin || p.settings.floorHeight !== doc.settings.floorHeight) this.ul.sync(doc);
    if (p.topo !== doc.topo || p.pads !== doc.pads) void this.syncTopo();
    this.renderAll(); this.recompute(); this.buyruq?.changed(); this.quti?.changed();
  }

  private recSeq = 0;
  private async recompute(): Promise<void> {
    // 11.11 (L4): eskirgan natija — faqat undan keyin yangi hisob boshlangan boʻlsa. Oldin `doc !== store.doc` edi: hisob paytida
    // faqat varaqlar / vaqt belgisi oʻzgarsa (onChange qayta hisob boshlamaydi) yangi natija ham tashlanib, KPI eski qolardi
    const seq = ++this.recSeq, doc = this.store.doc, live = this.distLive(), c = await this.compute.run(live === doc.settings.district ? doc : { ...doc, settings: { ...doc.settings, district: live } });   // 05.12 (sinov 34): tuman joydan
    if (seq !== this.recSeq) return;
    this.last = c; this.renderKpi(); this.refreshIssue(); this.telefon?.yangila(); this.planshet?.yangila(true);
    this.eskCards.live(doc, c);   // 10.12: eskiz kartalari (ochiq boʻlsa)
    this.scene.setRoofBoxes(doc, c.d.roofBoxes ?? []);   // 08.12 (T2): tom ustqurmalari workerdan
    { this.scene.setStreetOverlap(c.d.streetOverlap.flatMap(x => { const b = doc.buildings.find(y => y.id === x.bid); const top = b ? bLevels(doc.settings, b).top : 0; return x.polys.map(ring => ({ ring, top })); })); }
  }

  /** Binoni koʻcha koridoridan chiqarish: eng yaqin loyiha koʻchasi oʻqidan uzoqlashtirib, koridor + 0,5 m tashqarisiga suradi (30.10) */
  private pushOutOfStreet(bid: string): void {
    const m = this.outOfStreet(bid);
    if (!m) { toast(tr('Bino koʻcha koridorida emas')); return; }
    this.run(() => this.store.dispatch({ type: 'updateBuilding', id: bid, patch: { footprint: m.footprint } }));
    toast(tf('Bino koʻchadan ${d} m surildi', { d: fmt(m.sh, 1) }));
  }
  /** Binoni eng yaqin koʻcha koridoridan chiqarish: yangi kontur va surilish (m); koridorda boʻlmasa — null */
  private outOfStreet(bid: string): { footprint: LngLat[]; sh: number } | null {
    const doc = this.store.doc, b = doc.buildings.find(x => x.id === bid); if (!b) return null;
    const fr = frame(doc.origin), r = b.footprint.map(fr.toLocal), c: XY = [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
    let best: { d: number; n: XY; half: number; depth: number; main: boolean } | null = null;
    for (const s of doc.streets) {
      const ax = s.axis.map(fr.toLocal), half = profileWidth(profileById(s.profile)) / 2;
      for (let i = 0; i + 1 < ax.length; i++) {
        const A = ax[i], B = ax[i + 1], dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy || 1;
        const proj = (p: XY) => { const t = Math.max(0, Math.min(1, ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / L2)); const q: XY = [A[0] + dx * t, A[1] + dy * t]; return { q, d: Math.hypot(p[0] - q[0], p[1] - q[1]) }; };
        const pc = proj(c), n: XY = [(c[0] - pc.q[0]) / (pc.d || 1), (c[1] - pc.q[1]) / (pc.d || 1)];
        // bino uchlarining oʻqdan masofasi — eng yaqini koridor ichida boʻlsa, chuqurlik = half − min
        const dmin = Math.min(...r.map(p => { const pp = proj(p); const sgn = Math.sign((p[0] - pp.q[0]) * n[0] + (p[1] - pp.q[1]) * n[1]); return sgn * pp.d; }));   // 31.10: ishora (avval sgn·d = d² edi — qisman kirgan bino surilmasdi)
        const depth = half - dmin; if (depth <= 0) continue;
        if (!best || pc.d < best.d) best = { d: pc.d, n, half, depth, main: /magistral/.test(profileById(s.profile).cat ?? '') };
      }
    }
    if (!best) return null;
    // 04.11 (audit): 3+ qavatli turar joy — qizil chiziqdan H × 0,25 gacha (79-band, 2-jadval), aks holda redline-79 darhol buziladi
    const gap = this.normSet() === 'UA' ? (useDef(b.use).res > 0 && !isLowHouse(b) ? dbnStreet(best.main) : 0.5) : b.floors >= 3 && useDef(b.use).res > 0 ? Math.max(0.5, bLevels(doc.settings, b).top * 0.25) : 0.5;
    const sh = best.depth + gap, moved = r.map(p => [p[0] + best!.n[0] * sh, p[1] + best!.n[1] * sh] as XY);
    return { footprint: moved.map(fr.toGeo), sh };
  }

  /**
   * Sahna uslubi (07.12, R1 — topshiriq claude/topshiriq-renderer-uslublar-07-12.md): uslublar jadvali — `scene/styles2.ts`, sukut — Nozik (egasi qarori, 22.12; avval Yengil).
   * Eski tanlov (`albom`, `rangli`, `arctic`, `funksiya`, `minimal`) yangisiga koʻchiriladi (`startStyle`). Tungi mavzuda sahna
   * avtomatik Studiya, kunduzga qaytsa — oldingi uslub; tunda boshqa uslub tanlansa — shu tun uchun (saqlanmaydi).
   */
  private stylePref: SceneStyle2 = (() => { try { return startStyle(localStorage.getItem('mr-style'), localStorage.getItem('mr-style-v')); } catch { return STYLE_DEFAULT; } })();
  private night = false;
  private nightPick: SceneStyle2 | null = null;
  private get styleEff(): SceneStyle2 { return this.night ? this.nightPick ?? 'studiya' : this.stylePref; }
  private pickStyle(id: SceneStyle2): void { if (this.night) this.nightPick = id; else this.stylePref = id; this.syncFade(); }
  /** 25.12 (egasi): oq tuman masofasi — koʻrinish sozlamasi, uslub kabi brauzerda saqlanadi */
  private fogPref: number = (() => { try { return fogRange(localStorage.getItem('mr-tuman')); } catch { return FOG_R.def; } })();
  private pickFog(v: number, save = false): void { this.fogPref = v; this.scene.setFogRange(v); if (save) try { localStorage.setItem('mr-tuman', String(v)); } catch { /* */ } }
  private syncFade(): void {
    this.scene.setFogRange(this.fogPref);
    this.scene.setLook(this.styleEff);
    try { localStorage.setItem('mr-style', this.stylePref); localStorage.setItem('mr-style-v', STYLE_V); } catch { /* */ }
    document.querySelectorAll('[data-style]').forEach(b => { const on = String((b as HTMLElement).dataset.style === this.styleEff); b.setAttribute('aria-pressed', on); if (b.hasAttribute('aria-checked')) b.setAttribute('aria-checked', on); });
  }

  /* ---------- yuqori paneldagi ochiluvchi oynalar: uslub va kamera ---------- */
  private pop: HTMLElement | null = null;
  /** Hisob: kirilmagan — «Kirish», kirgan — pochta bosh harfi va menyu (pochta, balans, chiqish). Kirish talab qilinmasa — yashirin. */
  /** Til va tema (31.10, A variant): sarlavhada bitta tishli gʻildirak; ichida — oʻsha boshqaruvlar (id lar: langSw, themeBtn) */
  /** 08.12 (egasi: «Claude dagi kabi bitta Sozlamalar»): hisob va «⋯» — bitta tugma (#prefPop). Kirgan — ism harfi; menyu: balans, tanga,
   *  Loyihalar, til, tema, ulashish, «Sozlamalar» oynasi (ui/settings.ts), chiqish. id lar avvalgidek (#acctBal, #acctBuy, #acctCoins, #acctOut, #back, #langSw, #themeBtn) */
  private setOpts(): SetOpts { return { onLang: l => this.setLang(l), onLogout: () => this.afterLogout(), tour: () => startTour(0), scene: () => this.sceneSettings() }; }
  private afterLogout(): void { if (needsLogin(this.step.id)) this.go(STEPS.find(x => x.id === 'uchastka')!); }
  private acctOn(): boolean { return !!currentUser() && authRequired() && !isLinkOwner(); }
  private prefBtn(lang: HTMLElement, theme: HTMLElement): HTMLElement {
    const mi = (id: string, t: string, fn: () => void, sub = '') => h('button', { class: 'mi', id, onclick: () => { this.closePop(); fn(); } }, h('b', {}, tr(t)), sub ? h('span', {}, sub) : '');
    const b = this.popBtn('prefPop', tr('Sozlamalar'), () => {
      const m = this.acctOn() ? currentUser()! : null, who = m ? whoOf(m) : '';
      return h('div', { class: 'col menu-col acct-pop' },
        m ? h('div', { class: 'li um-who' }, h('b', {}, who), m.email && m.email !== who ? h('span', { class: 'sub' }, m.email) : '') : '',
        m ? h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Tangalar')), h('span', { class: 'v mono', id: 'acctBal' }, fmt(m.balance))) : '',
        m ? mi('acctBuy', 'Tanga sotib olish', () => void buyDialog()) : '',
        m ? mi('acctCoins', 'Mening tangalarim', () => void coinsDialog()) : '',
        m && autoPayOn() ? mi('acctAutoOff', 'Soʻramasdan yechishni oʻchirish', () => { autoPayOff(); toast(tr('Bu loyihada endi har toʻlovdan oldin soʻraladi')); }) : '',
        // 07.12 (qobiq 1b): «Loyihalar» — yuqori panel chap chetidan shu menyuga (id saqlangan)
        mi('back', 'Loyihalar', () => this.onExit()),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Til')), lang),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Tungi rejim')), theme),
        // 01.12: tor ekranda (≤ 1180 px) yuqori paneldagi «Ulashish» belgisi sigʻmaydi — shu menyuda (style.css)
        mi('shareMenu', 'Ulashish', () => void this.openShare()),
        mi('teamMenu', 'Izohlar va dahalar', () => this.openTeam()),
        mi('setOpen', 'Sozlamalar', () => openSettings(m ? 'hisob' : 'korinish', this.setOpts()), tr('Hisob, tangalar, til, kompaniya foizlari')),
        m ? mi('acctOut', 'Chiqish', () => void logout().then(() => { toast(tr('Hisobdan chiqdingiz')); this.afterLogout(); })) : '');
    });
    b.classList.add('ib', 'sm'); b.classList.remove('btn');
    const paint = () => {
      const m = this.acctOn() ? currentUser()! : null;
      if (m) { b.replaceChildren(h('span', {}, initialOf(m))); b.classList.add('acct-me'); b.title = whoOf(m); b.setAttribute('aria-label', `${tr('Hisob va sozlamalar')}: ${whoOf(m)}`); }
      else { b.replaceChildren(svgIcon(ICON_GEAR)); b.classList.remove('acct-me'); b.title = tr('Sozlamalar'); b.setAttribute('aria-label', tr('Sozlamalar')); }
    };
    paint(); this.off.push(onAuth(paint));
    return b;
  }
  /** Kirilmagan — yuqori panelda «Hisobga kirish» (#acctIn); kirgandan keyin hisob #prefPop da */
  private acctBtn(): HTMLElement {
    const box = h('span', { class: 'acct', id: 'acctBox' });
    const draw = () => {
      box.hidden = !authRequired();
      box.replaceChildren(currentUser() ? '' : h('button', { class: 'btn btn-sm', id: 'acctIn', onclick: () => void loginDialog() }, tr('Hisobga kirish')));
    };
    draw(); this.off.push(onAuth(draw)); this.off.push(onPrices(() => { this.root.querySelectorAll<HTMLElement>('[data-ptag]').forEach(el => { el.textContent = priceTag(el.dataset.ptag as Parameters<typeof priceTag>[0]); el.hidden = !el.textContent; }); this.root.querySelectorAll<HTMLElement>('[data-itag]').forEach(el => { el.textContent = itemTag(el.dataset.itag!); el.hidden = !el.textContent; }); }));   // faqat yozuvlar — panel qayta chizilmaydi (kiritilgan qiymatlar saqlanadi)
    if (authRequired() && !isLinkOwner()) void checkAuth();
    return box;
  }

  /* ---------- 22.12: buyruq satri (agent/buyruq) — taklif nusxada hisoblanadi, sahnada koʻrinadi, qabul odamda ---------- */
  private buyruq: BuyruqPanel | null = null;
  /** `yonda` — asboblar qatorining yonidagi tugma; sarlavhadagisi faqat telefonda koʻrinadi (buyruq.css) */
  private buyruqBtn(yonda = false): HTMLElement {
    const nom = soz('Yordamchi'), izoh = `${nom} (Ctrl+K)`;
    return h('button', { class: yonda ? 'rb bqtb' : 'btn agbtn', id: yonda ? 'buyruqTb' : 'buyruqBtn', type: 'button', 'aria-pressed': String(!!this.buyruq?.isOpen), 'aria-label': izoh, title: izoh, onclick: () => this.buyruqToggle() },
      svgIcon('<path d="M5 7l5 5-5 5"/><path d="M12 18h7"/>'), h('span', {}, nom));
  }
  private buyruqBosiq(v: boolean): void { this.root.querySelectorAll('#buyruqBtn,#buyruqTb').forEach(e => e.setAttribute('aria-pressed', String(v))); }
  /** 23.12 (egasi): alohida «Maslahatchi» yoʻq — bitta «Yordamchi»: vazifa yoziladi yoki aytiladi, savol berilsa javob beradi */
  private yordamBtn(): HTMLElement {
    void this.maslahatchi().then(m => { if (m && !this.agentOn) { this.agentOn = true; this.renderKpi(); } });
    return this.buyruqBtn();
  }
  /** «Yordamchi»da savollarga javob beruvchi: server yoqqan boʻlsa Lab serveri, boʻlmasa (prototipda) sahifaning Claude ulanishi */
  private mas: Promise<AgentPanel | null> | null = null;
  private maslahatchi(): Promise<AgentPanel | null> {
    return this.mas ??= (async () => {
      const c = await agentConfig(), server = !!c?.enabled && c.services.includes('mr'), api = server ? undefined : await namunaApi();
      if (!server && !api) return null;
      return new AgentPanel({ svc: 'mr', quick: [], tools: () => mrTools(this.agentHost()), project: () => this.store.doc.id, areaHa: () => this.last?.d.siteHa ?? 0, ...(api ? { api } : {}) });
    })().then(m => { if (!m) this.mas = null; return m; });
  }
  /** Buyruq hisobi: panel ham, obyekt oynasi ham shu bittasi bilan ishlaydi */
  private buyruqD: Dvigatel | null = null;
  private buyruqHujjat(): Project { const d = this.store.doc, live = this.distLive(); if (live === d.settings.district) return d; return this.buyruqDoc?.k === d ? this.buyruqDoc.v : (this.buyruqDoc = { k: d, v: { ...d, settings: { ...d.settings, district: live } } }).v; }
  private dvigatel(): Dvigatel {
    return this.buyruqD ??= new Dvigatel({
      doc: () => this.buyruqHujjat(),
      atrof: () => ({ osm: this.store.doc.context.loaded ? this.ctxMgr.current?.osm ?? null : null, inSite: this.scene.inSite.map(x => ({ id: x.id, rings: x.rings, h: x.h })), relyef: (() => { const c = this.store.doc.context, b = this.ctxMgr.current; return c.loaded && c.layers.relief && b?.terrain ? { tor: b.terrain, markaz: b.center } : null; })() }),
      loyiha: () => this.store.doc.id, ga: () => this.last?.d.siteHa ?? 0,
      hisob: x => { if (x.charged) { toast(tf('${n} tanga yechildi. Balans: ${b}', { n: fmt(x.charged), b: fmt(x.balance) })); void checkAuth(true); } },
    });
  }
  /** Sahnada taklif (null — joriy reja). Koʻcha kesimlari hujjatniki: boshqa hujjat chizilishidan oldin oʻshaniki oʻqiladi, aks holda kengaygan koʻcha eski enida chiqadi */
  private taklifKor(doc: Project | null, where: Result['where'] | null, yaqin = false): void {
    const d = doc ? ulash(this.store.doc, doc) : this.store.doc; if (doc && this.sel) { this.sel = null; this.renderAll(); }
    this.korinishTaklif = !!doc && koringanFarq(this.store.doc, doc);
    setUserProfiles(d.profiles ?? []); this.scene.setSelection(doc ? null : this.sel); this.safeSceneUpdate(d); this.scene.setLiteOff(this.materialKor()); this.issueId = null; this.scene.setIssues(d, where ?? null, yaqin); this.el.kpi.toggleAttribute('data-taklif', !!doc);
  }
  private buyruqToggle(open?: boolean): void {
    if (!this.buyruq) {
      this.buyruq = new BuyruqPanel({
        doc: () => this.buyruqHujjat(),
        korsat: (doc, where, yaqin = false) => { const T = this.yordamJoy; this.taklifKor(doc, where, yaqin && !T); if (T && yaqin && where) T.joyi(where); },
        tanlangan: () => ({ bino: this.marked.b.length ? this.marked.b : this.sel ? [this.sel] : [], kocha: this.selStreet ? [this.selStreet] : [], daha: this.selBlock }),
        tozala: () => this.tanlovTozala(),
        obyekt: () => this.tanlanganObyekt(), tanla: u => this.obyektTanla(u), manba: this.manba, oqlar: p => this.ekranOqlari(p),
        qabul: (t, yangi, nom) => { let ok = false; this.korinishEsla(t); this.run(() => { this.store.replace(eskizgaQoy(this.store.doc, t, yangi, this.eskizKpi(), nom), tf('Buyruq: ${n}', { n: nom })); ok = true; }); if (ok && yangi) this.eskCards.toggle(true); return ok ? this.buyruqHujjat() : null; },
        ruxsat: a => this.buyruqRuxsat(a), eskizJoyi: () => eskizJoyi(this.store.doc), bekor: () => this.store.undo(),
        stage: () => this.yordamJoy?.pill ?? this.el.stage, taklif: bor => this.yordamJoy?.taklif(bor), qisqa: () => !!this.yordamJoy,
        onClose: () => { this.buyruqBosiq(false); this.el.stage.parentElement?.removeAttribute('data-bq'); },
        maslahat: () => this.maslahatchi(),
      }, this.dvigatel());
      this.root.append(this.buyruq.el);
    }
    const p = this.buyruq, want = open ?? !p.isOpen;
    if (want) { this.quti?.yop(); p.open(); } else if (p.isOpen) p.close();
    this.buyruqBosiq(want); this.el.stage.parentElement?.toggleAttribute('data-bq', want);
  }
  private tanlovTozala(): void { this.sel = null; this.selStreet = null; this.selBlock = null; this.scene.select(null); this.scene.selectStreet(null); this.scene.selectBlock(null); this.setMarked([], []); this.renderAll(); }
  /** Telefon varagʻi ochgan boʻlsa: «Hozir / Taklif» joyi va varaqqa xabarlar (ui/telefon/yordamchi) */
  private yordamJoy: { pill: HTMLElement; taklif(bor: boolean): void; joyi(w: NonNullable<Result['where']>): void } | null = null;
  private yordamchiTel(): YordamchiHost {
    return {
      mount: (joy, pill, o) => { this.yordamJoy = { pill, ...o }; this.buyruqToggle(true); joy.append(this.buyruq!.el); return this.buyruq!.kutilmoqda; },
      dispose: () => { this.buyruqToggle(false); this.yordamJoy = null; this.root.append(this.buyruq!.el); if (this.sel || this.selStreet || this.selBlock != null) this.tanlovTozala(); },
      tanla: id => { if (this.buyruq?.korinmoqda) return; this.tanlovTozala(); if (id) this.obyektTanla({ tur: 'bino', ids: [id], nuqta: [0, 0], z: 0 }); this.buyruq?.tanlov(); },
      huquq: () => getVia(this.store.doc.id).then(canWrite),
    };
  }
  private buyruqDoc: { k: Project; v: Project } | null = null;
  /** Sahnada tanlangan obyekt, ushlangandek: paneldagi buyruq faqat oʻshanga berilishi uchun */
  private tanlanganObyekt(): Ushlangan | null {
    const doc = this.store.doc, fr = frame(doc.origin), joy = (p: XY) => ({ nuqta: p, z: this.scene.H(p[0], p[1]) });
    const ids = this.marked.b.length ? this.marked.b : this.sel ? [this.sel] : [], b = doc.buildings.find(q => q.id === ids[0]);
    if (b) return { tur: 'bino', ids: [...ids], ...joy(centroid(b.footprint.map(fr.toLocal) as XY[])) };
    const st = doc.streets.find(q => q.id === this.selStreet), o = st && st.axis.map(fr.toLocal) as XY[];
    if (st && o) return { tur: 'kocha', ids: [st.id], ...joy(o[Math.floor(o.length / 2)]) };
    const d = this.selBlock != null ? this.plan().blocks[this.selBlock] : undefined;
    return d ? { tur: 'daha', ids: [this.unitName(this.selBlock!)], ...joy(centroid(d.rings[0])) } : null;
  }
  private obyektTanla(u: Ushlangan): void {
    const doc = this.store.doc;
    if (u.tur === 'bino') { const ids = (u.ids as string[]).filter(id => doc.buildings.some(b => b.id === id)); if (ids.length > 1) this.setMarked(ids, []); else if (ids.length) { this.sel = ids[0]; this.scene.select(ids[0]); } else return; }
    else if (u.tur === 'kocha') { const id = String(u.ids[0]); if (!doc.streets.some(q => q.id === id)) return; this.selStreet = id; this.scene.selectStreet(id); }
    else { const i = this.plan().blocks.findIndex((_, k) => this.unitName(k) === u.ids[0]); if (i < 0) return; this.selBlock = i; this.scene.selectBlock(i); }
    this.renderAll();
  }
  /** Sahnaning shu nuqtasida ekrandagi «oʻngga» va «yuqoriga» */
  private ekranOqlari(p: XY): Qulf['ekran'] {
    const z = this.scene.H(p[0], p[1]), o = this.scene.toScreen(p[0], p[1], z), a = this.scene.toScreen(p[0] + 10, p[1], z), b = this.scene.toScreen(p[0], p[1] + 10, z), ax = a.x - o.x, ay = a.y - o.y, bx = b.x - o.x, by = b.y - o.y, D = ax * by - bx * ay;
    if (Math.abs(D) < 1e-6) return undefined;
    const yon = (u: number, v: number): XY => { const x = (u * by - bx * v) / D, y = (ax * v - u * ay) / D, L = Math.hypot(x, y) || 1; return [x / L, y / L]; };
    return { ong: yon(1, 0), yuqori: yon(0, -1) };
  }
  /* 23.12 (egasi: «tanlangan binoni fasadini qizil gʻishtli qil»): oq chizmada («Nozik») rang va material faqat «Fasad va tom»da koʻrinadi.
     Buyruq koʻrinishni oʻzgartirsa, ular taklif koʻrinib turganda va qoʻllangach shu qadamda ham koʻrinadi */
  private korinishTaklif = false;
  private korinishIz: { qadam: string; bino: Map<string, string> } | null = null;
  private materialKor(): boolean {
    const q = this.korinishIz;
    return this.step.id === 'fasad' || this.korinishTaklif || (q?.qadam === this.step.id && this.store.doc.buildings.some(b => q.bino.get(b.id) === koringani(b)));
  }
  /** Qabuldan oldin: koʻrinishi oʻzgaradigan binolar eslanadi; Ctrl+Z qilinsa, oʻz-oʻzidan oʻchadi */
  private korinishEsla(t: Project): void {
    const eski = new Map(this.store.doc.buildings.map(b => [b.id, koringani(b)])), bino = new Map(this.korinishIz?.qadam === this.step.id ? this.korinishIz.bino : []);
    for (const b of t.buildings) if (koringani(b) !== (eski.get(b.id) ?? koringani())) bino.set(b.id, koringani(b));
    if (bino.size) this.korinishIz = { qadam: this.step.id, bino };
  }

  /* ---------- 22.12: obyektni bosib turib buyruq berish (agent/buyruq: ushla — harakat, kontur — chizma, quti — oyna) ---------- */
  private kontur: Kontur | null = null;
  private quti: ObyektQuti | null = null;
  private qutiK: Promise<ObyektQuti> | null = null;
  private manba: Manba = {
    dahalar: () => { const doc = this.store.doc, fr = frame(doc.origin), c = doc.buildings.map(b => ({ id: b.id, c: centroid(b.footprint.map(fr.toLocal)) })); return this.plan().blocks.map((b, i) => ({ nom: this.unitName(i), ga: b.area / 1e4, vazifa: b.use, ring: b.rings[0], bino: c.filter(x => pointIn(x.c, b.rings)).map(x => x.id) })); },
    bino: id => { const s = this.scene.inSite.find(x => x.id === id); if (s) return { id, h: s.h, ring: s.rings[0], ichida: true }; const o = this.ctxMgr.current?.osm.buildings.find(x => x.id === id), fr = frame(this.store.doc.origin); return o ? { id, h: o.h, ring: o.rings[0].map(fr.toLocal) as XY[], ichida: false } : null; },
    yol: id => { const r = this.ctxRoads().find(x => x.id === id), fr = frame(this.store.doc.origin); return r ? { id, en: r.w, nom: r.name, pts: r.pts.map(fr.toLocal) as XY[] } : null; },
  };
  private readonly yerH = (x: number, y: number): number => this.scene.H(x, y);
  private konturOl(): Kontur { if (!this.kontur) { this.kontur = new Kontur(ps => this.scene.nuqtaEkran(ps)); this.el.scene.after(this.kontur.el); } return this.kontur; }
  /** Ekran nuqtasidagi obyekt: loyiha binosi, atrofdagi bino, loyiha koʻchasi, daha, atrofdagi yoʻl. Koʻp tanlovdan biri bosilsa — tanlovning hammasi */
  private obyektTop(x: number, y: number): Ushlangan | null {
    const doc = this.store.doc, hit = this.scene.pickBuildingHit(x, y), b = hit && doc.buildings.find(q => q.id === hit.id);
    if (hit && b) {
      const r = b.footprint.map(frame(doc.origin).toLocal) as XY[], g = Math.min(...r.map(p => this.scene.H(p[0], p[1]))), ids = this.marked.b.length > 1 && this.marked.b.includes(b.id) ? this.marked.b : [b.id]; let devor = 0, bd = Infinity;
      r.forEach((a, k) => { const q = r[(k + 1) % r.length], dx = q[0] - a[0], dy = q[1] - a[1], t = Math.max(0, Math.min(1, ((hit.p[0] - a[0]) * dx + (hit.p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a[0] + t * dx - hit.p[0], a[1] + t * dy - hit.p[1]); if (d < bd) { bd = d; devor = k; } });
      return { tur: 'bino', ids, nuqta: hit.p, z: hit.y, ...(hit.wall && ids.length === 1 ? { qavat: floorAt(doc.settings, b, hit.y - g), devor } : {}) };
    }
    if (hit) return null;
    const cid = this.scene.pickAnyContext(x, y), cb = cid != null ? this.manba.bino(cid) : null;
    if (cid != null && cb) { const c = centroid(cb.ring); return { tur: 'atrof', ids: this.marked.c.length > 1 && this.marked.c.includes(cid) ? this.marked.c : [cid], nuqta: c, z: Math.min(...cb.ring.map(p => this.scene.H(p[0], p[1]))) + cb.h }; }
    const p = this.scene.pick(x, y); if (!p) return null; const rp = this.scene.pickRoadPoint(x, y) ?? p, z = this.scene.H(p[0], p[1]), sid = this.streetAt(rp); if (sid) return { tur: 'kocha', ids: [sid], nuqta: rp, z };
    const rid = this.osmRoadAt(rp), yol: Ushlangan | null = rid != null ? { tur: 'yol', ids: this.marked.r.length > 1 && this.marked.r.includes(rid) ? this.marked.r : [rid], nuqta: rp, z } : null;
    if (yol && this.step.id === 'kocha') return yol; const i = this.blockIndexAt(p); return i != null ? { tur: 'daha', ids: [this.unitName(i)], nuqta: p, z } : yol;
  }
  /**
   * 22.12 (egasi: «koʻchani ushlab turib, uni Koʻchasozga oʻtkazib tahrirlash mumkinmi»): bitta koʻcha ushlansa — uning Koʻchasoz oynasi.
   * Obyekt oynasining birinchi tugmasi. och(x, y) — oyna shu nuqtadan chiqadi
   */
  private ksXizmat(u: Ushlangan): { id: string; nom: string; och(x: number, y: number): void } | null {
    if (u.tur === 'bino') { const b = u.ids.length === 1 ? this.store.doc.buildings.find(x => x.id === u.ids[0]) : null; return b && this.bkBor && !this.bkNega(b) ? { id: 'bin', nom: tr('Binokorda ochish'), och: () => this.openBinokor(b.id) } : null; }
    const k = u.tur === 'kocha' && u.ids.length === 1 && !this.locked(STEPS.find(x => x.id === 'kocha')!) ? this.store.doc.streets.findIndex(x => x.id === u.ids[0]) : -1; if (k < 0) return null;
    return { id: 'ks', nom: tr('Koʻchasozda tahrirlash'), och: (x, y) => { const st = this.store.doc.streets[k]; if (st?.id === u.ids[0]) this.openKsWin(st, profileById(st.profile), k, { x, y }); } };
  }
  /* ---------- 24.12 (egasi: «master rejadagi binoni ushlab Binokorga oʻtish va uni tahrirlab master rejaga qaytarish») — core/binokor.ts, ui/binokorga.ts ---------- */
  /** «Binokorda ochish» hozircha faqat kompyuterda: telefon va planshetdagi Binokorda «Master rejaga qaytarish» yoʻq (egasi tasdiqlagan, 24.12) */
  private get bkBor(): boolean { return qurilma() === 'kompyuter'; }
  /** Nega Binokorda ochilmaydi (matn) yoki null */
  private bkNega(b: Building): string | null { return bkTosiq(b.footprint.map(frame(this.store.doc.origin).toLocal), b); }
  /** Bino hozir Binokordagi koʻrinishida turibdimi. Master rejada oʻlchami oʻzgarsa yoʻq: qayta ochib qaytarilguncha oddiy koʻrinishda chiziladi */
  private bkli(b: Building): boolean { return !!b.bk && !!bkShakl(b, b.footprint.map(frame(this.store.doc.origin).toLocal)); }
  /** Binokordan qaytgan bino qulflangan: oʻlchami, shakli va qavatlari qulf ochilmaguncha oʻzgarmaydi, surish va burish ochiq */
  private qulfli(b: Building): boolean { return !!b.bk && bkQulf(b, b.footprint.map(frame(this.store.doc.origin).toLocal)); }
  private openBinokor(id: string, from?: Element | null): void {
    const doc = this.store.doc, i = doc.buildings.findIndex(x => x.id === id), b = doc.buildings[i]; if (!b) return; const nega = this.bkNega(b), nom = `B-${i + 1}`; if (nega) { toast(tr(nega)); return; }
    let p: string | null = null; try { p = binokorgaYoz(doc, b, nom); } catch (e) { console.error(e); toast(tr('Bino Binokorga oʻtmadi: brauzer xotirasi toʻlgan')); return; }
    if (!p) { toast(tr('Bu binoni Binokorda ochib boʻlmadi')); return; }
    zanjirYoz(doc.id, { tur: 'bino_seksiya', dan: 'mr', ga: 'bin', nom, obj: b.id, payload: { id: p, updated: doc.updated } });
    void this.saver.flush().finally(() => otishTo('bin', `./binokor.html?p=${p}`, from));
  }
  /** Binokordan qaytgan binolar: bitta amal bilan qoʻyiladi (Ctrl+Z bilan qaytadi), nima oʻzgarganini obyekt oynasi aytadi */
  private consumeBk = (): void => {
    if (document.hidden) return; const N = binokordanOl(this.store.doc.id); if (!N.length) return;
    let oxir: BkNatija | null = null, reja = false;
    this.run(() => this.store.batch(() => { for (const n of N) {
      const doc = this.store.doc, i = doc.buildings.findIndex(x => x.id === n.b), b = doc.buildings[i], q = b && !(b.bk && b.bk.t >= n.t) ? bkQabul(doc, b, n) : null; if (!q) continue;   // eski natija (masalan, bulutdan qaytgan) qayta qoʻyilmaydi
      this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: q }); oxir = n; reja = !!n.j && JSON.stringify(n.j) !== JSON.stringify(b.bk?.j); zanjirYoz(doc.id, { tur: 'bino_seksiya', dan: 'bin', ga: 'mr', nom: `B-${i + 1}`, obj: b.id, payload: n.iz });
    } }, tr('Binokordan qaytdi')));
    if (!oxir) { if (N.some(n => !this.store.doc.buildings.some(b => b.id === n.b))) toast(tr('Binokordan qaytgan bino rejada yoʻq: u oʻchirilgan')); return; }
    this.bkKor(oxir, reja);
  };
  private bkKor(n: BkNatija, reja: boolean): void {
    const doc = this.store.doc, b = doc.buildings.find(x => x.id === n.b), s = b && binoShakl(doc, [b.id], this.yerH).hajm.find(h => h.tom); if (!b || !s) return;
    const r = b.footprint.map(frame(doc.origin).toLocal), matn = qaytdiMatni(yuborilgani(n.id), { L: n.L, B: n.B, n: b.floors, um: Math.round(binoMaydoni(b, r)), xon: bkXonadon(b, r) ?? 0 }, reja), qisqa = () => toast(tf('Binokordan qaytdi. ${a}', { a: matn }));
    if (this.telefon || this.buyruq?.korinmoqda) { qisqa(); return; }
    void this.qutiYukla().then(q => { if (this.store.doc.buildings.includes(b)) q.natija({ tur: 'bino', ids: [b.id], nuqta: centroid(s.ring), z: s.z1 }, tr('Binokordan qaytdi'), matn); }).catch(qisqa);
  }
  private qutiYukla(): Promise<ObyektQuti> {
    return this.qutiK ??= import('../agent/buyruq/quti').then(m => this.quti = new m.ObyektQuti({
      sahna: this.el.scene, manba: this.manba, H: this.yerH, ekran: ps => this.scene.nuqtaEkran(ps), kontur: this.konturOl(), doc: () => this.buyruqHujjat(),
      maydon: () => { const b = this.el.scene.getBoundingClientRect(), q = this.boshJoy(false, 420); if (q.x1 - q.x0 >= 360 && q.y1 - q.y0 >= 200) return q; const u = this.el.stage.querySelector('.mapctl')?.getBoundingClientRect(), y0 = u && b.bottom - u.bottom >= 216 ? u.bottom - b.top + 8 : 60; return { x0: 8, y0, x1: b.width - 8, y1: b.height - 8 }; },   // past oynada ham «Uslub, Qatlamlar» qatori ostiga kirmaydi
      sur: (x, y, dx, dy) => { const b = this.el.scene.getBoundingClientRect(); this.scene.surEkran(x + b.left, y + b.top, dx, dy); },
      oqlar: p => this.ekranOqlari(p),
      korsat: (doc, where, yaqin = false) => this.taklifKor(doc, where, yaqin),
      ruxsat: a => this.buyruqRuxsat(a),
      qabul: (t, nom) => { let ok = false; this.korinishEsla(t); this.run(() => { this.store.replace(eskizgaQoy(this.store.doc, t, false, this.eskizKpi(), nom), tf('Buyruq: ${n}', { n: nom })); ok = true; }); return ok ? this.buyruqHujjat() : null; },
      xizmat: u => this.ksXizmat(u),
      bekor: () => this.store.undo(), toliq: x => { this.buyruqToggle(true); this.buyruq!.ol(x); }, yopildi: () => undefined,
    }, this.dvigatel()));
  }
  /** Bosib turishni bilmagan odamga bir martalik ishora: sahna oʻrtasiga yaqin binoda (agent/buyruq/ishora) */
  private ishora: Ishora | null = null;
  private async ishoraKor(marta = 0): Promise<void> {
    const m = await import('../agent/buyruq/quti'); if (!m.ishoraKerak() || (navigator.webdriver && !(window as { __ishora?: boolean }).__ishora)) return;
    const B = this.el.scene.getBoundingClientRect(), q = this.boshJoy(false, 420), band = this.tool || this.mode !== 'select' || this.sahna || this.sframe || this.world.open || this.quti?.ochiq || this.buyruq?.isOpen || this.sel || document.querySelector('.tour-root,.gx,dialog[open],.modal');
    const doc = this.store.doc, cv = this.scene.renderer.domElement, x0 = q.x0 + (q.x1 - q.x0) * .42, y0 = q.y0 + (q.y1 - q.y0) * .62; let eng: { u: Ushlangan; d: number; y: number } | null = null;
    if (!band && q.x1 - q.x0 >= 300 && q.y1 - q.y0 >= 200) for (const b of doc.buildings) {
      const s = binoShakl(doc, [b.id], this.yerH).hajm.find(h => h.tom); if (!s) continue; const c = centroid(s.ring), p = this.scene.nuqtaEkran([[c[0], c[1], s.z1]])[0]; if (!p || p.x < q.x0 + 30 || p.x > q.x1 - 30 || p.y < q.y0 + 110 || p.y > q.y1 - 30 || document.elementFromPoint(p.x + B.left, p.y + B.top) !== cv) continue;
      const d = Math.hypot(p.x - x0, p.y - y0); if (eng && d >= eng.d) continue; const u = this.obyektTop(p.x + B.left, p.y + B.top); if (u?.tur === 'bino' && u.ids[0] === b.id) eng = { u: { ...u, nuqta: c, z: s.z1 }, d, y: p.y };
    }
    if (!eng) { if (marta < 12) { const t = window.setTimeout(() => void this.ishoraKor(marta + 1), 5000); this.off.push(() => clearTimeout(t)); } return; }
    const u = eng.u, mc = this.root.querySelector('.mapctl')?.getBoundingClientRect(), x1 = !mc || eng.y - 130 > mc.bottom - B.top ? B.width - 14 : q.x1;
    this.ishora = new m.Ishora(this.el.scene, ps => this.scene.nuqtaEkran(ps), this.konturOl(), binoShakl(doc, u.ids as string[], this.yerH), [u.nuqta[0], u.nuqta[1], u.z], { x0: q.x0, x1 }, 'Binoni bosib turing', 'Shunda buyruq faqat shu binoga beriladi', () => { this.ishora = null; }); this.ishora.och();
  }
  /** Obyekt oynasini ochish: bosib turish, oʻng tugma menyusi, bino asboblari qatori */
  private qutiOch(u: Ushlangan, barmoq = false): void {
    if (this.buyruq?.korinmoqda) { this.kontur?.qayt(); toast('Avval paneldagi taklifni qoʻllang yoki rad eting'); return; }
    this.buyruqToggle0();   // oyna va panel bir vaqtda turmaydi: joy obyektga qoladi
    const t = this.sel || this.selStreet || this.selBlock != null; if (this.selStreet || this.tugId || this.selVtx != null) this.pickStreet(null); if (this.sel) { this.sel = null; this.scene.select(null); } if (this.selBlock != null) { this.selBlock = null; this.scene.selectBlock(null); }
    if (this.marked.b.length || this.marked.c.length || this.marked.r.length) this.setMarked([], []); if (this.osmPick) { this.osmPick = null; this.scene.setPreview([]); } if (t) this.renderAll();
    void import('../agent/buyruq/quti').then(m => m.ishoraOrgandi());
    void this.qutiYukla().then(q => { if (q.och(u, barmoq)) toast('Qoʻllanmagan taklif olib tashlandi'); }).catch(e => { this.kontur?.qayt(); console.error(e); toast('Oyna ochilmadi. Sahifani yangilab koʻring.'); });
  }

  /* ---------- savollar: «Nega?» va javob beruvchining loyihaga qarashi (faqat oʻqiydi) ---------- */
  private agentOn = false;
  private buyruqToggle0(): void { if (this.buyruq?.isOpen) this.buyruqToggle(false); }
  /** «Nega?» (meʼyor qatori) — panel shu band bilan ochiladi */
  private agentAsk(r: Result): void {
    const savol = tf('Nega «${t}» (${c}) bajarilmagan? Raqamlar va tuzatish yoʻlini ayting.', { t: tr(r.title), c: `${r.source.doc} · ${r.source.clause}` });
    this.buyruqToggle(true); void this.buyruq!.sora(savol, 'mr.why_fail');
  }
  private agentHost(): MrHost {
    return {
      doc: () => this.store.doc, derived: () => this.last?.d ?? null, rules: () => this.allRules(), tep: () => this.tep(),
      normSet: () => String(this.normSet()), step: () => this.step.id,
      highlight: (ids) => { const bids = ids.filter(id => this.store.doc.buildings.some(b => b.id === id)); this.scene.setIssues(this.store.doc, bids.length ? { bids } : null); return bids.length; },
      quote: (action) => quoteApi([action], this.last?.d.siteHa ?? 0),
      clause: (doc, clause) => agentApi.clause(doc, clause),
    };
  }

  private popBtn(id: string, label: string, body: () => HTMLElement, dir: 'down' | 'up' = 'down', icon?: string): HTMLElement {
    const b = h('button', { class: icon ? 'mapbtn glassbar popbtn' : 'btn popbtn', id, title: label, 'aria-haspopup': 'true', 'aria-expanded': false, onclick: (e: MouseEvent) => {
      e.stopPropagation();
      const was = this.pop?.dataset.for === id; this.closePop(); if (was) return;
      const p = h('div', { class: 'pop', 'data-for': id, 'data-dir': dir, role: 'dialog', 'aria-label': label }); p.append(body());
      p.addEventListener('click', ev => ev.stopPropagation());
      const r = b.getBoundingClientRect();
      if (dir === 'up') { p.style.bottom = `${window.innerHeight - r.top + 8}px`; p.style.right = `${Math.max(8, window.innerWidth - r.right)}px`; p.style.maxHeight = `${r.top - 20}px`; }
      else if (icon) { p.style.top = `${r.bottom + 6}px`; p.style.right = `${Math.max(8, window.innerWidth - r.right)}px`; p.style.maxHeight = `${window.innerHeight - r.bottom - 20}px`; }
      else { p.style.top = `${r.bottom + 6}px`; p.style.left = `${Math.max(8, Math.min(window.innerWidth - 330, r.left))}px`; }
      document.body.append(p); this.pop = p; b.setAttribute('aria-expanded', 'true');
      const off = (ev: MouseEvent) => { if (!ev.isTrusted) return; this.closePop(); document.removeEventListener('click', off); document.removeEventListener('keydown', esc, true); };
      setTimeout(() => { if (this.pop === p) { document.addEventListener('click', off); this.popOff = () => document.removeEventListener('click', off); } }, 0);
      // Esc — menyuni yopadi (sahna asbobiga yetmaydi)
      const esc = (ev: KeyboardEvent) => { if (ev.key !== 'Escape') return; document.removeEventListener('keydown', esc, true); if (this.pop !== p) return; ev.stopPropagation(); this.closePop(); document.removeEventListener('click', off); };
      document.addEventListener('keydown', esc, true);
    } });
    if (icon) b.append(svgIcon(icon), h('span', {}, label)); else b.append(h('span', {}, label), svgIcon(IC.chevDown));
    return b;
  }
  /** 09.12 (egasi tasdiqlagan prototip): eskizlar — loyiha nomi yonida; roʻyxat, nusxa / toza, asosiy (ui/eskizui.ts, core/eskiz.ts) */
  private eskizBtn(): HTMLElement {
    const b = this.popBtn('eskizPop', tr('Eskizlar'), () => eskizMenu({
      doc: () => this.store.doc, close: () => this.closePop(), kpi: () => this.eskizKpi(), cards: () => this.eskCards.toggle(true),
      apply: (next, label) => this.run(() => this.store.replace(next, label)),
    }));
    b.classList.add('eskb'); paintEskizBtn(b, this.store.doc); this.el.eskiz = b;
    return b;
  }
  /** 10.12 (2-bosqich): sahna pastidagi eskiz kartalari va solishtirish jadvali */
  private eskCardsI: EskizCards | null = null;
  private get eskCards(): EskizCards {
    return this.eskCardsI ??= new EskizCards({
      doc: () => this.store.doc, stage: this.el.stage, openMenu: () => this.el.eskiz?.click(),
      prep: d => { const live = this.distLive(); return live === d.settings.district ? d : { ...d, settings: { ...d.settings, district: live } }; },
      switchTo: (id, name) => this.run(() => this.store.replace({ ...switchEskiz(this.store.doc, id, this.eskizKpi()), updated: new Date().toISOString() }, tf('Eskizga oʻtish: ${n}', { n: name }))),
    });
  }
  /** Joriy eskizning oxirgi hisobi — roʻyxatda va boshqa eskizga oʻtganda saqlanadi */
  private eskizKpi(): EskizKpi | undefined {
    const c = this.last; if (!c) return undefined;
    const u = c.results.find(r => r.id === 'umn-66');
    const k: EskizKpi = { ...(c.d.gfa ? { gfa: Math.round(c.d.gfa) } : {}), ...(u?.value ? { umn: Math.round(u.value * 100) / 100 } : {}), ...(c.d.population ? { pop: Math.round(c.d.population) } : {}) };
    try { k.fail = this.allRules(true).filter(r => r.status === 'fail').length; } catch { /* meʼyorlar hali hisoblanmagan */ }
    return k;
  }
  /** Boshqa xizmatga oʻtish: avval hujjat saqlanadi, keyin shu loyiha bilan ochiladi (?p= — kontekst manzilda, holat loyihaga ajratilgan) */
  private svcGo(id: XizmatId, from?: Element | null): void {
    // 23.12 (egasi: «6 ta kadr hech qayerda chiqmayapti»): nuqtalar qatori kichik ekranda yashirinadi — menyudagi «Render» ham rakurs tanlovini ochadi
    if (id === 'ren') { this.renPick(this.root.querySelector('#svcPop') ?? from!); return; }
    this.closePop();
    if (id === 'chz') { if (needsLogin() || !this.last) this.openCh(); else otishRun('chz', () => this.openCh(), from ?? undefined); return; }   // hisob tugamagan boʻlsa parda tayyor boʻlgandagina chiqadi
    const href = `${svcLinks(this.store.doc.id)[id]}${id === 'bg' && this.selBlock != null ? `&blk=${this.selBlock}` : ''}`;
    void this.saver.flush().finally(() => otishTo(id, href, from));
  }
  /** 3-PR (14.11): «Master reja ▾» — shu loyiha ichida boshqa xizmatni ochish (izohli roʻyxat; tartibi hamma joyda bir xil — ui/xizmatlar.ts) */
  private svcBtn(): HTMLElement {
    const ID: Record<SvcTabId, string> = { ks: 'svcKs', joy: 'svcJoy', bin: 'svcBin', bg: 'svcBg', ys: 'svcYs', chz: 'svcChz', dk: 'svcDk', ren: 'svcRen' };
    const b = this.popBtn('svcPop', tr('Shu loyihada boshqa xizmat'), () => h('div', { class: 'col menu-col' },
      ...mrXizmatlar().flatMap(x => x.id === 'mr' ? [] : [h('button', { class: 'mi', id: ID[x.id], 'data-svc': x.id, onclick: (e: Event) => this.svcGo(x.id, e.currentTarget as Element) }, h('i', { class: 'bl' }), h('b', {}, tr(x.name)), h('span', {}, tr(SVC_TABS[x.id].note)))])));
    b.className = 'svcbadge svcbtn'; b.dataset.svc = 'mr';
    b.replaceChildren(h('i'), h('span', {}, tr('Master reja')), svgIcon(IC.chevDown));
    return b;
  }
  /** 01.12 (yagona ish muhiti, 1-bosqich): menyu yonida xizmat tablari — bitta bosishda; sigʻmasa yashirinadi (ui/svctabs.ts).
   *  05.12 (egasi): Master rejadan Renderga — saqlangan rakurslar koʻrinib turadi, tanlangani asos rasm boʻlib oʻtadi */
  private svcTabsEl(): HTMLElement {
    return svcTabs(svcTabOrder().map((id): SvcTab => ({ id, go: from => { if (id === 'ren') this.renPick(from); else this.svcGo(id, from); } })));
  }
  private fitTabs = (): void => { const t = this.root.querySelector<HTMLElement>('.top'); if (t) fitSvcTabs(t); };
  /** 16.12 (saytda sinov: «Render» tabi baʼzan ochilib darrov yopilardi): menyu bandini bosib yopilgan popning hujjatdagi «tashqariga bosish» tinglovchisi
   *  qolib ketardi va keyingi popni birinchi bosishdayoq yopardi — endi closePop uni ham olib tashlaydi */
  private popOff: (() => void) | null = null;
  private closePop(): void { this.popOff?.(); this.popOff = null; if (!this.pop) return; this.root.querySelector(`#${this.pop.dataset.for}`)?.setAttribute('aria-expanded', 'false'); this.pop.remove(); this.pop = null; }
  private refreshPop(): void { const p = this.pop; if (!p) return; const id = p.dataset.for!; p.replaceChildren(id === 'stylePop' || id === 'sahnaStyle' ? this.stylePop() : id === 'layPop' ? this.layPop() : this.camPop()); }

  /** 11.11: sahna fon xaritasi — shablonda och vektor fon (sputnik — faqat qoʻlda, context.gsSat), «Asl uslub»da — context.base */
  private get effBase(): 'maket' | 'sputnik' { const d = this.store.doc; return sceneBase(d.gstyle, d.context); }
  /** shablon foni faolmi (shablon tanlangan va sputnik qoʻlda yoqilmagan) */
  private get gsBg(): boolean { const g = this.store.doc.gstyle; return !!g && g !== 'joriy' && this.effBase === 'maket'; }
  /** stilistik xarita palitrasi: shablonda — «gs:<id>», aks holda foydalanuvchi tanlovi */
  private get palKey(): string { return this.gsBg ? `gs:${this.store.doc.gstyle}` : basePrefs().pal; }
  /** Fon tanlovi: shablonda — faqat context.gsSat (asl uslubdagi tanlov saqlanadi), aks holda — context.base */
  private pickBase(k: 'maket' | 'sputnik'): void {
    const g = this.store.doc.gstyle, gs = !!g && g !== 'joriy';
    this.run(() => this.store.dispatch({ type: 'setContext', patch: gs ? { gsSat: k === 'sputnik' } : { base: k } }));
  }
  /** 08.12 (egasi tanlovi «Eskizdagidek qil»): «Uslub» — bitta uslub tanlovi (9), fon (Sxematik · Sunʼiy yoʻldosh · Dunyo), yigʻiq «Fon rangi va nomlar».
   *  Koʻchdi (id lar oʻsha): grafika shabloni (#scGStyle) — «Taqdimot» menyusiga;
   *  sahna tafsiloti (#liteSeg), batafsil fasad (#detOn), qogʻoz (#paperOn) — Sozlamalar › Koʻrinish (bir marta tanlanadi) */
  private stylePop(): HTMLElement {
    const cs = this.store.doc.context, img = !!this.ctxMgr.current?.imagery, eb = this.effBase, gsBg = this.gsBg;
    const li = (k: string, sub: string, ctl: Node) => h('div', { class: 'li' }, h('span', { class: 'k' }, k, sub ? h('span', { class: 'sub' }, sub) : ''), ctl);
    const tile = (attrs: Record<string, unknown>, t: string, sub: string) => h('button', { class: 'tile', ...attrs }, h('b', {}, t), h('span', { class: 'sub' }, sub));
    const pal = !(cs.loaded || eb === 'sputnik') && !gsBg;
    const more = h('details', { class: 'how', id: 'palMore' }, h('summary', {}, h('span', { style: 'display:flex;flex-direction:column;gap:1px' }, h('b', {}, tr('Fon rangi va nomlar')), h('span', { class: 't-small', style: 'font-weight:400' }, tf('${n} rang · koʻcha nomlari', { n: Object.keys(PALETTES).length })))),
      h('div', { class: 'col', style: 'gap:8px' },
        h('div', { class: 'ugrp', role: 'group', id: 'palSw', 'aria-label': tr('Xarita uslubi') }, h('div', {}, ...Object.entries(PALETTES).map(([k, p]) =>
        h('button', { class: 'uchip', 'data-pal': k, title: p.n, 'aria-pressed': basePrefs().pal === k, onclick: () => { setBasePrefs({ pal: k }); void this.showBaseMap(); this.refreshPop(); } },
          h('i', { style: `background:linear-gradient(135deg, ${p.bg} 0 45%, ${p.bld} 45% 70%, ${p.water} 70%)` }), tr(p.n))))),
        h('div', { class: 'group' }, li(tr('Koʻcha va joy nomlari'), '', sw({ id: 'palLab', label: tr('Koʻcha va joy nomlari'), on: basePrefs().labels, onchange: v => { setBasePrefs({ labels: v }); void this.showBaseMap(); } })))
      )) as HTMLDetailsElement;
    more.open = this.palOpen; more.addEventListener('toggle', () => { this.palOpen = more.open; });
    return h('div', { class: 'popbody' },
      // 07.12 (R1): uslublar bitta guruhda — namuna (fon, atrof, loyiha, uslub rangi) va nom; izoh — sichqoncha ustida
      h('div', { class: 'glabel' }, h('span', {}, tr('Uslub')), h('span', {}, tf('${n} ta', { n: STYLES2.length }))),
      h('div', { class: 'tiles c4', id: 'styleSw', role: 'radiogroup', 'aria-label': tr('Uslub') }, ...STYLES2.map(x => {
        const key = x.zone?.turar ?? (x.fn ? '#e0a47c' : undefined) ?? x.accent?.top ?? x.mat?.gisht[0] ?? x.proj.side;
        return h('button', { class: 'tile', role: 'radio', 'data-style': x.id, 'aria-pressed': x.id === this.styleEff, 'aria-checked': x.id === this.styleEff, title: tr(x.note), onclick: () => this.pickStyle(x.id) },
          h('i', { 'aria-hidden': 'true', style: `display:block;width:100%;height:14px;margin-bottom:4px;border-radius:4px;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.14);background:linear-gradient(135deg, ${x.bg} 0 34%, ${x.ctx.side} 34% 52%, ${key} 52% 78%, ${x.proj.line} 78%)` }),
          h('b', {}, tr(x.tkey ?? x.name)));
      })),
      h('div', { class: 'glabel' }, h('span', {}, tr('Fon')), gsBg ? h('span', { id: 'baseGs' }, tr('shablon rangida')) : ''),
      h('div', { class: 'tiles c3', role: 'group', id: 'baseSw' }, ...([['maket', cs.loaded ? 'Maket' : 'Stilistik', cs.loaded ? 'oq relyef, OSM qatlamlari' : 'cheksiz vektor xarita'], ['sputnik', 'Sunʼiy yoʻldosh', img || !cs.loaded ? 'Esri World Imagery' : 'atrofni qayta yuklang']] as const).map(([k, t, n]) =>
        tile({ 'data-base': k, 'aria-pressed': eb === k, disabled: k === 'sputnik' && !img && cs.loaded, onclick: () => { this.pickBase(k); this.refreshPop(); } }, tr(t), tr(n))),
        // 08.12 (egasi: Uslub soddalashtirish): «Dunyo» — fon tanlovi qatorida
        tile({ id: 'worldBtn', title: tr('Dunyo xaritasi'), onclick: () => { this.closePop(); void this.openWorld(); } }, tr('Dunyo'), tr('butun xarita'))),
      gsBg ? h('span', { class: 't-small', id: 'baseGsNote' }, tr('Grafika shablonida fon — shablonning och vektor xaritasi. Sunʼiy yoʻldoshni shu yerda qoʻlda yoqish mumkin.')) : '',
      pal ? more : '',
      this.store.doc.site ? this.fogRow() : '',
      h('span', { class: 't-small' }, tr('Fon va uslub faqat koʻrinishga taʼsir qiladi — loyiha, hisob-kitob va meʼyorlar oʻzgarmaydi.')));
  }
  private palOpen = false;
  /** 25.12 (egasi: «oq tumanni uzoqlashtirib, yaqinlashtirsa boʻladigan»): siljitkich — uchastka chegarasidan toʻliq fongacha masofa */
  private fogRow(): HTMLElement {
    const max = this.scene.fogMax(this.store.doc), cur = Math.min(max, this.fogPref), val = h('span', { class: 'num', id: 'fogVal' }, `${fmt(cur)} ${tr('m')}`);
    return h('div', { class: 'col', style: 'gap:4px', id: 'fogRow', title: tr('Atrof uchastka chegarasidan shu masofada butunlay fonga singadi') },
      h('div', { class: 'glabel' }, h('span', {}, tr('Oq tuman masofasi')), val),
      h('div', { style: 'padding:0 6px' }, range({ id: 'fogR', min: FOG_R.min, max, step: FOG_R.step, value: cur, 'aria-label': tr('Oq tuman masofasi'),
        oninput: v => { val.textContent = `${fmt(v)} ${tr('m')}`; this.pickFog(v); }, onchange: v => this.pickFog(v, true) })));
  }
  /** «Taqdimot» menyusi: sahna rejimi, Grafika, Chizmadon, qatlamlarga ajratish (22.12 — alohida oyna, avval sahnadagi «Portlatilgan qatlamlar» edi) va grafika shabloni (08.12) */
  private presBody(): HTMLElement {
    return h('div', { class: 'col menu-col' },
        // 22.12 (egasi: «Mijozga taqdimot»): koʻrinishdan koʻrinishga uchadigan toʻliq ekranli oyna — oʻz yengil sahnasi bilan, birinchi bosilganda yuklanadi
        ((bor: boolean) => h('button', { class: 'mi', 'data-t': 'mijozga', disabled: !bor, style: bor ? '' : 'pointer-events:none', onclick: () => { this.closePop(); this.mijozgaOch(); } }, h('b', { style: bor ? '' : 'color:var(--muted)' }, tr('Mijozga koʻrsatish')), bor ? h('span', {}, tr('Koʻchaga, hovliga va istalgan deraza oldiga uchib boriladigan toʻliq ekranli taqdimot')) : h('small', { style: 'font-size:12px;line-height:17px;color:var(--muted)' }, tr('Avval binolar kerak — «Hajmlar» qadamida yarating.'))))(this.store.doc.buildings.some(b => b.floors > 0)),   // small — izoh emas, sabab: izohlar yashirilganda ham koʻrinadi
        // 18.11 (T1, egasi: taqdimotda noutbuk ekranida sahna koʻrinmay qoldi): sahna rejimi; P / Esc
        h('button', { class: 'mi', id: 'sahnaBtn', 'aria-pressed': String(this.sahna), onclick: () => { this.closePop(); this.setSahna(!this.sahna); } }, h('b', {}, tr('Sahna rejimi (P)')), h('span', {}, tr('Panellar yashiriladi — taqdimot uchun. Chiqish: Esc'))),
        h('button', { class: 'mi', id: 'gxOpen', onclick: () => { this.closePop(); this.startFrame(); } }, h('b', {}, tr('Grafika')), h('span', {}, tr('Masshtabli varaqlar: bosh reja, zonalash, figure-ground, landshaft — SVG/PNG'))),
        h('button', { class: 'mi', id: 'chOpen', onclick: () => { this.closePop(); this.openCh(); } }, h('b', {}, tr('Chizmadon')), h('span', {}, tr('Taqdimot albomi va tahlil diagrammalari'))),
        h('button', { class: 'mi', 'data-t': 'qatlamlar', disabled: !qatlamBor(this.store.doc), onclick: () => { this.closePop(); void this.openQatlamlar(); } }, h('b', {}, tr('Qatlamlarga ajratish')), qatlamBor(this.store.doc) ? '' : h('small', {}, tr('Avval koʻcha yoki bino chizing'))),   // small — izoh emas, sabab: izohlar yashirilganda ham koʻrinadi
      ...this.presExtras());
  }
  private mijozgaOch(): void { void import('../taqdimot').then(m => m.taqdimotOch({ doc: this.store.doc, scene: this.scene })).catch(e => toast((e as Error).message)); }
  private async openQatlamlar(): Promise<void> {
    const doc = this.store.doc, { scene } = this;
    (this.root.querySelector('#presPop') as HTMLElement | null)?.focus();   // oyna yopilganda klaviatura shu tugmaga qaytadi
    try { const { qatlamlarOch } = await import('../qatlamlar'); qatlamlarOch(doc, { mavjud: scene.inSite, yollar: scene.atrofYollari, fayl: `${safe(doc.name)}_qatlamlar.png` }); }
    catch (e) { toast((e as Error).message); }
  }
  private presExtras(): HTMLElement[] {
    const gs = h('details', { class: 'how', id: 'gsMore' }, h('summary', {}, tr('Grafika shabloni')),
      // c74: sahna grafika shabloni — loyihada saqlanadi (doc.gstyle); funksiya ranglari va daraxtlar; varaqlar va albom — oʻz sozlamasida
      h('div', { class: 'col', style: 'gap:6px' },
        h('span', { class: 't-small', id: 'gsNote' }, tr('funksiya ranglari — loyihada, varaqlar bilan bir xil')),
        gstylePicker('scGStyle', this.store.doc.gstyle, v => { this.run(() => this.store.dispatch({ type: 'setGStyle', id: v })); this.refreshPres(); }))) as HTMLDetailsElement;
    gs.open = this.gsOpen; gs.addEventListener('toggle', () => { this.gsOpen = gs.open; });
    return [gs];
  }
  private gsOpen = false;
  private refreshPres(): void { const p = this.pop; if (p?.dataset.for !== 'presPop') return; p.replaceChildren(this.presBody()); }
  /** 08.12: Sozlamalar › Koʻrinish — Master reja sahnasi (bir marta tanlanadi, shu brauzerda saqlanadi) */
  private sceneSettings(): HTMLElement[] {
    const li = (k: string, sub: string, ctl: Node) => h('div', { class: 'set-row' }, h('div', { class: 'set-k' }, h('b', {}, k), sub ? h('span', {}, sub) : ''), h('div', { class: 'set-v' }, ctl));
    return [
      li(tr('Sahna tafsiloti'), tr('Sodda: uzoqdan derazalar va daraxt tanalari koʻrsatilmaydi'), this.liteSeg()),
      li(tr('Batafsil fasad (3D)'), tr('derazalar, romlar, balkonlar'), sw({ id: 'detOn', label: tr('Batafsil fasad (3D)'), on: this.scene.detail, onchange: v => { this.scene.setDetail(v); try { localStorage.setItem('mr-detail', v ? '1' : '0'); } catch { /* */ } } })),
      li(tr('Qogʻoz teksturasi'), tr('mayda don va gʻijim — faqat ekranda, eksportga kirmaydi'), sw({ id: 'paperOn', label: tr('Qogʻoz teksturasi'), on: this.el.scene.hasAttribute('data-paper'), onchange: v => { this.el.scene.toggleAttribute('data-paper', v); try { localStorage.setItem('mr-paper', v ? '1' : '0'); } catch { /* */ } } })),
    ];
  }

  /* ---------- tahliliy qatlamlar: qavatlar soni, yuza qizishi, suv bosish (HAND), namlik (TWI) ---------- */
  private mapKind: 'yoq' | 'issiq' | 'hand' | 'twi' | 'kor' | 'kor0' = 'yoq';
  /** Koʻrinish tekshiruvi (VGA): hozir va loyiha — bir hisob, kesh (13.11) */
  private korCache: { key: string; pts: XY[]; hozir: Float32Array; loyiha: Float32Array; inSite: boolean[]; cell: number } | null = null;
  private korW: Worker | null = null;
  private mapInfo: MapInfo | null = null;
  private mapBusy = false;
  private hydroCache: { key: string; hy: Hydro; g: TerrainGrid; c0: XY } | null = null;
  /**
   * 09.12 (egasi: «hududdagi cheklovlar ham alohida qatlam boʻlib, oʻchirib-yoqsa boʻlsin»): «Qatlamlar» oynasida cheklovlar turi boʻyicha —
   * har biri oʻz kaliti bilan (obyekt + SMZ / muhofaza zonasi birga). Faqat sahna koʻrinishi: hisob, meʼyor tekshiruvi va varaqlar oʻzgarmaydi.
   */
  private static LIM_COL: Partial<Record<LimitKind, string>> = { qabriston: '#5b4a6e', temiryol: '#7a5c99', elu: '#7a4fb0', suv: '#2f7fb5', sanoat: '#b0443a', obyekt: '#c8682c', meros: '#8e2f2f' };
  private limLayers(): HTMLElement | '' {
    const ls = this.store.doc.limits ?? []; if (!ls.length) return '';
    const kinds = Editor.LIM_KINDS.map(([k]) => k).filter(k => ls.some(l => l.kind === k)), hid = this.scene.limitHidden;
    const set = (next: Set<string>) => { this.scene.setLimitHidden(next); try { localStorage.setItem('mr-limhide', JSON.stringify([...next])); } catch { /* */ } this.refreshPop(); };
    const allOn = kinds.every(k => !hid.has(k));
    return h('div', { class: 'col', id: 'limLay', style: 'gap:6px' },
      h('div', { class: 'glabel' }, h('span', {}, tr('Hudud cheklovlari')), h('span', {}, tf('${n} ta', { n: ls.length }))),
      h('div', { class: 'row', style: 'justify-content:space-between;align-items:center' }, h('span', { class: 't-small' }, tr('obyekt va uning SMZ / muhofaza zonasi')),
        h('button', { class: 'btn btn-ghost btn-sm', id: 'limLayAll', type: 'button', onclick: () => set(new Set(allOn ? kinds : [])) }, tr(allOn ? 'Hammasini oʻchirish' : 'Hammasini yoqish'))),
      h('div', { class: 'leg ulcats', id: 'limLayList' }, ...kinds.map(k => {
        const on = !hid.has(k), n = ls.filter(l => l.kind === k).length;
        return h('div', { 'data-limk': k },
          h('label', { class: 'ulsw', style: 'cursor:default' }, h('i', { style: `background:${Editor.LIM_COL[k] ?? '#b8901c'}` })),
          h('span', { style: on ? '' : 'opacity:.45;text-decoration:line-through' }, this.limName(k)), h('b', {}, String(n)),
          sw({ label: tf('${c} — koʻrsatish', { c: this.limName(k) }), on, onchange: v => { const nx = new Set(hid); if (v) nx.delete(k); else nx.add(k); set(nx); } }));
      })),
      hid.size ? h('span', { class: 't-small', id: 'limLayNote' }, tr('Yashirilgan cheklovlar faqat sahnada koʻrinmaydi — hisob va meʼyor tekshiruvi ularni hisobga oladi.')) : '');
  }
  private layPop(): HTMLElement {
    const li2 = (k: string, sub: string, ctl: Node) => h('div', { class: 'li' }, h('span', { class: 'k' }, k, h('span', { class: 'sub' }, sub)), ctl);
    const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
    const cs = this.store.doc.context;
    return h('div', { class: 'popbody' },
      cs.loaded && this.ctxMgr.current ? this.ctxLayerChips() : '',
      this.ul.section(),
      this.limLayers(),
      h('div', { class: 'glabel' }, h('span', {}, tr('Yozuvlar'))),
      h('div', { class: 'col', style: 'gap:6px' }, h('span', { class: 't-small', style: 'font-weight:600;color:var(--ink-2)' }, tr('Daha va yer uchastkasi')),
        h('div', { class: 'seg sm', id: 'lblMode', role: 'group', 'aria-label': tr('Daha va yer uchastkasi') }, ...LABEL_MODES.map(m => h('button', { 'data-lmode': m.id, 'aria-pressed': this.scene.labelMode === m.id, onclick: () => { this.scene.setLabelMode(m.id); this.refreshPop(); } }, tr(m.name)))),
        h('span', { class: 't-small' }, tr('Avtomatik — masshtab va boʻsh joyga qarab (sukut). Boshqasi — eng yuqori daraja; sigʻmasa baribir pasayadi.'))),
      (() => { const d = h('details', { class: 'how', id: 'lblMore' }, h('summary', {}, h('span', { style: 'display:flex;flex-direction:column;gap:1px' }, h('b', {}, tr('Batafsil yozuvlar')), h('span', { class: 't-small', style: 'font-weight:400' }, tr('qavatlar, koʻcha nomlari, uy raqamlari, P/V')))),
        h('div', { class: 'col', style: 'gap:8px' },
      h('div', { class: 'group' },
          li2(tr('Qavatlar soni'), tr('bino tomida, faqat ≥ 1:2000 da'), sw({ id: 'flOn', label: tr('Qavatlar soni (raqam)'), on: this.scene.floorLabels, onchange: v => this.scene.setFloorLabels(v) })),
          li2(tr('Koʻcha nomlari'), tr('oʻq boʻylab'), sw({ id: 'stNames', label: tr('Koʻcha nomlari'), on: this.scene.streetNames, onchange: v => this.scene.setStreetNames(v) })),
          li2(tr('Atrof binolari raqami'), 'OSM', sw({ id: 'hNums', label: tr('Atrof binolari raqami'), on: this.scene.houseNums, onchange: v => this.scene.setHouseNums(v) })),
          li2(tr('Avtoturargoh belgilari'), tr('P — pandus va yer osti parkovka, V — shamollatish shaxtasi'), sw({ id: 'pvOn', label: tr('Avtoturargoh belgilari'), on: this.scene.entryMarks, onchange: v => this.scene.setEntryMarks(v) }))),
        h('details', { class: 'how' }, h('summary', {}, svgIcon(IC.info), tr('Qanday tanlanadi')), h('div', {}, tr('Har uchastkada binolardan 2 m nari eng katta boʻsh toʻrtburchak topiladi. 3 → 2 → 1 daraja ketma-ket sinaladi; birinchi sigʻgani chiziladi. Ekranda shrift 12/11 px, varaqda 3,5/2,5 mm (GOST 2.304-81 qatoridan). Sigʻmagan yozuvlar «Yer uchastkalari» jadvalida.')))
        )) as HTMLDetailsElement; d.open = this.lblOpen; d.addEventListener('toggle', () => { this.lblOpen = d.open; }); return d; })(),
      // 08.12 (egasi: «Qatlamlar»ni soddalashtirish): yer sathi xaritalari — oʻz qadamida (6 · 9 · 10); bu yerda faqat yoqilgani va oʻchirish
      this.mapKind !== 'yoq' ? h('div', { class: 'glabel' }, h('span', {}, tr('Tahlil xaritasi'))) : '',
      this.mapKind !== 'yoq' ? h('div', { class: 'li', id: 'mapActive' }, h('span', { class: 'k' }, tr(MAP_NAME[this.mapKind]), h('span', { class: 'sub' }, tf('${n}-qadam', { n: STEPS.find(x => x.id === MAP_STEP[this.mapKind])?.n ?? '' }))),
        h('button', { class: 'ib sm', id: 'mapOff', title: tr('Xaritani olib tashlash'), 'aria-label': tr('Xaritani olib tashlash'), onclick: () => void this.runMap('yoq') }, svgIcon(IC.x))) : '',
      this.mapBusy ? h('div', { class: 'note' }, kutYoz(tr('Hisoblanmoqda…'), 'mapBusy')) : '',
      h('span', { class: 't-small' }, tr('Yer sathi xaritalari — oʻz qadamida: yuza qizishi — 6-qadam, koʻrinish — 9-qadam, suv bosish (HAND) va namlik (TWI) — 10-qadam.')),
      this.mapInfo ? h('div', { class: 'glabel' }, h('span', {}, tr('Xarita legendasi')), h('span', {}, tr('tanlangan xarita boʻyicha'))) : '',
      this.mapInfo ? h('div', { class: 'leg' }, ...this.mapInfo.bins.map(b => h('div', {}, h('i', { style: `background:${hex(b.color)}` }), h('span', {}, tr(b.label))))) : '');
  }
  private lblOpen = false;
  /** 08.12: yer sathi xaritasi tugmalari — qadam panelida (6: yuza qizishi · 9: koʻrinish · 10: HAND, TWI) */
  private mapTiles(keys: (typeof this.mapKind)[]): HTMLElement {
    const opt = (k: typeof this.mapKind) => h('button', { class: 'tile', 'data-map': k, 'aria-pressed': this.mapKind === k, disabled: this.mapBusy, onclick: () => void this.runMap(this.mapKind === k ? 'yoq' : k) }, h('b', {}, tr(MAP_NAME[k])), h('span', { class: 'sub' }, tr(MAP_NOTE[k])));
    return h('div', { class: 'col', id: 'mapTiles', style: 'gap:6px;margin-top:14px' },
      h('div', { class: 'glabel' }, h('span', {}, tr('Yer sathi xaritasi'))),
      h('div', { class: 'tiles c2' }, ...keys.map(opt)),
      this.mapBusy ? h('div', { class: 'note' }, kutYoz(tr('Hisoblanmoqda…'), 'mapBusy2')) : '',
      h('span', { class: 't-small' }, tr('Xarita loyiha oʻzgarsa avtomatik yangilanmaydi — qayta tanlang. Qayta bosilsa — olib tashlanadi.')));
  }
  private renderMapLegend(): void {
    let el = this.el.stage.querySelector<HTMLDivElement>('.maplegend');
    if (!this.mapInfo) { el?.remove(); return; }
    if (!el) { el = h('div', { class: 'maplegend', role: 'status' }); this.el.stage.append(el); }
    const m = this.mapInfo, hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
    el.replaceChildren(h('b', {}, tr(m.title)), h('div', { class: 'legend' }, ...m.bins.map(b => h('div', {}, h('i', { style: `background:${hex(b.color)}` }), tr(b.label)))),
      ...m.stats.map(t => h('div', { class: 'st' }, t)), h('div', { class: 'nt' }, tr(m.note)),
      h('button', { class: 'ib sm', title: 'Yopish', 'aria-label': 'Xaritani olib tashlash', onclick: () => void this.runMap('yoq') }, svgIcon(IC.x)));
  }
  private async runMap(k: typeof this.mapKind): Promise<void> {
    this.mapKind = k;
    if (k === 'yoq') { this.scene.setGroundMap(null); this.mapInfo = null; this.renderMapLegend(); this.refreshPop(); if (['quyosh', 'xizmat', 'muhandis'].includes(this.step.id)) this.renderPanel(); return; }
    this.mapBusy = true; this.refreshPop(); if (['quyosh', 'xizmat', 'muhandis'].includes(this.step.id)) this.renderPanel();
    try { if (k === 'issiq') await this.heatMap(); else if (k === 'kor' || k === 'kor0') await this.korMap(k === 'kor0'); else this.hydroMap(k); }
    catch (e) { toast((e as Error).message); this.mapKind = 'yoq'; this.mapInfo = null; this.scene.setGroundMap(null); }
    finally { this.mapBusy = false; this.refreshPop(); this.renderMapLegend(); if (['quyosh', 'xizmat', 'muhandis'].includes(this.step.id)) this.renderPanel(); }
  }
  /** hisob oynasi: uchastka (+ chekka) yoki markaz atrofida 250 m */
  private mapWindow(margin: number): [number, number, number, number] {
    const doc = this.store.doc, fr = frame(doc.origin);
    const pts = [...(doc.site?.rings[0] ?? []), ...doc.buildings.flatMap(b => b.footprint)].map(fr.toLocal);
    if (!pts.length) return [-250, -250, 250, 250];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    return [Math.min(...xs) - margin, Math.min(...ys) - margin, Math.max(...xs) + margin, Math.max(...ys) + margin];
  }
  private async heatMap(): Promise<void> {
    const doc = this.store.doc, fr = frame(doc.origin), sc = this.sheetCtx();
    const [x0, y0, x1, y1] = this.mapWindow(120), cell = Math.max(4, Math.sqrt((x1 - x0) * (y1 - y0) / 14000));
    const prisms = this.aroundPrisms(x0, y0, x1, y1, 150);
    const pb = prisms.map(pr => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of pr.ring) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a, b, c, d]; });
    const inB = (p: XY) => prisms.some((pr, i) => p[0] >= pb[i][0] && p[0] <= pb[i][2] && p[1] >= pb[i][1] && p[1] <= pb[i][3] && pointIn(p, [pr.ring]));
    const pts: XY[] = [];
    for (let x = x0 + cell / 2; x < x1; x += cell) for (let y = y0 + cell / 2; y < y1; y += cell) { const p: XY = [x, y]; if (!inB(p)) pts.push(p); }
    const z = pts.map(p => this.scene.H(p[0], p[1]));
    const steps = [] as { alt: number; az: number; dt: number }[];
    const jm = seasonMonth(7, placeOf(doc.origin[0], doc.origin[1]).south);   // mahalliy yoz: shimol — iyul, janub — yanvar
    for (let t = 11; t <= 17.001; t += 0.5) { const q = sunPosition(localToUtcAt(2026, jm, 15, t, doc.origin[1], doc.origin[0]), doc.origin[1], doc.origin[0]); if (q.alt > 3) steps.push({ alt: q.alt, az: q.az, dt: 0.5 }); }
    const total = steps.reduce((a, s) => a + s.dt, 0);
    let sun: Float32Array;
    try {
      this.sunW ??= new Worker(new URL('../workers/sun.worker.ts', import.meta.url), { type: 'module' });
      sun = await new Promise<Float32Array>((ok, no) => { const w = this.sunW!; w.onmessage = e => ok(e.data.hours); w.onerror = e => no(e); w.postMessage({ id: 2, pts, z, prisms, steps }); });
    } catch { sun = insolation(pts, z, prisms, steps); }
    const plan = computePlan(doc), yardsL = doc.settings.yards ? landscape(doc).filter(y => !y.z) : [];
    const { cover, canopy } = coverClassifier({
      streets: doc.streets.map(s => ({ axis: s.axis.map(fr.toLocal), parts: profileById(s.profile).parts })),
      blocks: plan.blocks.map(b => ({ rings: b.rings, use: b.use })), site: doc.site?.rings.map(r => r.map(fr.toLocal)) ?? null,
      roads: (sc?.roads ?? []).filter(r => !doc.streets.some(s => s.osm === r.id) && !(doc.removedRoads ?? []).includes(r.id)), green: sc?.green ?? [], water: sc?.water ?? [],
      yards: yardsL.map(y => ({ green: y.green, hard: [...y.paving, ...y.paths, ...y.play.map(q => [q.ring])] })),
      trees: [...(sc?.trees ?? []).filter(t => !doc.site || !pointIn(t, doc.site.rings.map(r => r.map(fr.toLocal)))), ...projectStreetsGeo(doc.streets.map(s => ({ id: s.id, axis: s.axis.map(fr.toLocal), parts: profileById(s.profile).parts })), () => 0, [], { rounds: endShapes(doc), curbR: doc.settings.recon ? CURB_R_RECON : CURB_R }).trees, ...yardsL.flatMap(y => y.trees)],
    });
    const T = pts.map((p, i) => surfaceT(cover(p), total ? 1 - sun[i] / total : 0, canopy(p)));
    this.scene.setGroundMap(pts, T.map(heatColor), cell);
    this.heatCache = { pts, cols: T.map(heatColor), cell, buildings: doc.buildings, streets: doc.streets, info: null as unknown as MapInfo };
    const site = doc.site?.rings.map(r => r.map(fr.toLocal));
    const inS = site ? pts.map(p => pointIn(p, site)) : pts.map(() => true);
    const S = T.filter((_, i) => inS[i]), O = T.filter((_, i) => !inS[i]), mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
    this.mapInfo = {
      title: 'Yuza qizishi (taxmin), °C', bins: HEAT_BINS,
      stats: [tf('Uchastka: oʻrtacha ${a} °C · ≥ 52 °C — ${b} %', { a: fmt(mean(S), 1), b: fmt(S.filter(t => t >= 52).length / (S.length || 1) * 100, 0) }), ...(O.length ? [tf('Atrof (120 m): oʻrtacha ${a} °C', { a: fmt(mean(O), 1) })] : [])],
      note: '15 iyul, 11:00–17:00: qoplama turi (OSM va loyiha) + binolar soyasi + daraxt toji. Sunʼiy yoʻldosh oʻlchovi emas — variantlarni solishtirish uchun.',
    };
    this.heatCache.info = this.mapInfo; this.heatCache.stat = { mean: mean(S), hot: S.filter(t => t >= 52).length / (S.length || 1) };
  }
  /** Koʻrinish tekshiruvi: bir xil toʻrda hozir (mavjud OSM binolari) va loyiha; rang shkalasi bir xil (0 – πR²) */
  private async korMap(hozir: boolean): Promise<void> {
    const doc = this.store.doc, fr = frame(doc.origin), R = 100;
    const [x0, y0, x1, y1] = this.mapWindow(60), cell = Math.max(3, Math.sqrt((x1 - x0) * (y1 - y0) / 14000));
    const key = JSON.stringify([doc.buildings.map(b => [b.footprint, b.floors]), doc.removed ?? [], doc.site?.rings ?? null, this.ctxMgr.current?.osm.buildings.length ?? 0, Math.round(cell * 10)]);
    if (this.korCache?.key !== key) {
      if (!await useHeavy('view')) { this.mapKind = 'yoq'; return; }
      track('mr/calc/view');
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rad = Math.hypot(x1 - x0, y1 - y0) / 2 + R + 20;
      const now = (this.ctxMgr.current?.osm.buildings ?? []).map(b => b.rings[0].map(fr.toLocal) as XY[]).filter(r => r.length > 2 && Math.hypot(r[0][0] - cx, r[0][1] - cy) < rad);
      const plan = this.aroundPrisms(x0, y0, x1, y1, R + 20).map(p => p.ring);
      const pts: XY[] = []; for (let x = x0 + cell / 2; x < x1; x += cell) for (let y = y0 + cell / 2; y < y1; y += cell) pts.push([x, y]);
      const job: KorJob = { pts, hozir: now, loyiha: plan, R };
      let out: KorOut;
      try {
        this.korW ??= new Worker(new URL('../workers/korinish.worker.ts', import.meta.url), { type: 'module' });
        out = await new Promise<KorOut>((ok, no) => { const w = this.korW!; w.onmessage = e => { if (e.data.out) ok(e.data.out); else if (e.data.prog != null) { const el = document.getElementById('mapBusy'); if (el) el.textContent = tf('Hisoblanmoqda… ${p} %', { p: Math.round(e.data.prog * 100) }); } }; w.onerror = e => no(e); w.postMessage({ id: 3, job }); });
      } catch { out = korinishVga(job); }
      const site = doc.site?.rings.map(r => r.map(fr.toLocal));
      this.korCache = { key, pts, hozir: out.hozir, loyiha: out.loyiha, inSite: pts.map(p => (site ? pointIn(p, site) : true)), cell };
    }
    const C = this.korCache!, v = hozir ? C.hozir : C.loyiha, vmax = Math.PI * R * R, P: XY[] = [], cols: number[] = [];
    v.forEach((a, i) => { if (!Number.isNaN(a)) { P.push(C.pts[i]); cols.push(korColor(a, vmax)); } });
    this.scene.setGroundMap(P, cols, C.cell);
    const a = korStat(C.loyiha, C.inSite, C.cell), b = korStat(C.hozir, C.inSite, C.cell), m2 = (x: number) => fmt(Math.round(x / 10) * 10, 0);
    this.mapInfo = {
      title: hozir ? 'Koʻrinish — hozir, m²' : 'Koʻrinish — loyiha, m²',
      bins: [0, 0.25, 0.5, 0.75, 1].map((t, i) => ({ color: KOR_COLS[i], label: i === 0 ? 'yopiq' : i === 4 ? `${fmt(Math.round(vmax / 1000) * 1000, 0)} m² · ${tr('ochiq')}` : `${fmt(Math.round(vmax * t / 1000) * 1000, 0)} m²` })),
      stats: [
        tf('Uchastka, mediana: loyiha ${a} · hozir ${b} m²', { a: m2(a.med), b: m2(b.med) }),
        tf('Eng yopiq 10 %: loyiha ${a} gacha · hozir ${b} gacha m²', { a: m2(a.p10), b: m2(b.p10) }),
        tf('1 000 m² dan tor joy: loyiha ${a} % · hozir ${b} %', { a: fmt(a.low * 100, 0), b: fmt(b.low * 100, 0) }),
        tf('Binolardan boʻsh joy: loyiha ${a} ga · hozir ${b} ga', { a: fmt(a.freeHa, 1), b: fmt(b.freeHa, 1) }),
      ],
      note: 'Har nuqtadan 100 m radiusda atrofga (360°) koʻrinadigan maydon (izovist, Benedikt 1979; VGA, Turner 2001). Faqat binolar toʻsadi — daraxt, devor hisobga olinmaydi. Hozir — OSM dagi mavjud binolar.',
    };
  }
  private hydroMap(k: 'hand' | 'twi'): void {
    const d = this.hydroData(k);
    this.scene.setGroundMap(d.pts, d.cols, d.cell);
    this.mapInfo = d.info;
  }
  /** HAND / TWI katakchalari va legenda — sahna qatlami ham, varaq ham shundan (06.11) */
  private hydroData(k: 'hand' | 'twi'): { pts: XY[]; cols: number[]; cell: number; info: MapInfo } {
    const b = this.ctxMgr.current, doc = this.store.doc, fr = frame(doc.origin);
    if (!b?.terrain) throw new Error('Relyef yuklanmagan: 1-qadamda atrofni yuklang (relyef qatlami bilan)');
    const key = `${b.fetched}|${doc.origin.join(',')}`;
    if (this.hydroCache?.key !== key || this.hydroCache.g !== b.terrain) {
      const g = b.terrain, c0 = fr.toLocal(g.center);
      const lines = b.osm.waterways.map(w => w.pts.map(p => { const q = fr.toLocal(p); return [q[0] - c0[0], q[1] - c0[1]] as XY; }));
      this.hydroCache = { key, hy: hydrology(g, lines), g, c0 };
    }
    const { hy, g, c0 } = this.hydroCache, pts: XY[] = [], cols: number[] = [], vals: number[] = [];
    for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) {
      const c = j * g.n + i, x = -g.radius + i * g.step, y = -g.radius + j * g.step; if (x * x + y * y > g.radius * g.radius) continue;
      const v = k === 'hand' ? hy.hand[c] : hy.twi[c];
      const bin = k === 'hand' ? HAND_BINS.find(q => v < q.max) : TWI_BINS.find(q => v >= q.min);
      if (!bin) continue;
      pts.push([x + c0[0], y + c0[1]]); cols.push(bin.color); vals.push(v);
    }
    const site = doc.site?.rings.map(r => r.map(fr.toLocal));
    let stats: string[] = [];
    if (site) {
      let n = 0, a = 0, bb = 0;
      for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) { const p: XY = [-g.radius + i * g.step + c0[0], -g.radius + j * g.step + c0[1]]; if (!pointIn(p, site)) continue; n++; const v = k === 'hand' ? hy.hand[j * g.n + i] : hy.twi[j * g.n + i]; if (k === 'hand' ? v < 1 : v >= 12) a++; if (k === 'hand' ? v < 2 : v >= 10) bb++; }
      stats = [k === 'hand' ? tf('Uchastka: < 1 m — ${a} %, < 2 m — ${b} %', { a: fmt(a / (n || 1) * 100, 0), b: fmt(bb / (n || 1) * 100, 0) }) : tf('Uchastka: TWI ≥ 12 — ${a} %, ≥ 10 — ${b} %', { a: fmt(a / (n || 1) * 100, 0), b: fmt(bb / (n || 1) * 100, 0) })];
    }
    const info = k === 'hand'
      ? { title: 'Suv bosish xavfi — HAND', bins: HAND_BINS, stats, note: 'Drenaj (OSM soy, kanal, ariq yoki oqim ≥ 2 ga) ustidan balandlik, relyef 10 m. Skrining: yomgʻir kanalizatsiyasi hisobga olinmaydi.' }
      : { title: 'Topografik namlik indeksi — TWI', bins: TWI_BINS, stats, note: 'ln(a / tan β): yuqori qiymat — suv yigʻiladigan, yerosti suvi yaqin pastliklar. Relyef 10 m.' };
    return { pts, cols, cell: g.step, info };
  }
  private heatCache: { pts: XY[]; cols: number[]; cell: number; buildings: unknown; streets: unknown; info: MapInfo; /** 04.12: SWOT uchun — uchastka oʻrtachasi va ≥ 52 °C ulushi */ stat?: { mean: number; hot: number } } | null = null;
  /** 06.11 (egasi: yer sathi xaritalari varaqlarga): varaq uchun maʼlumot — HAND/TWI relyefdan darhol, yuza qizishi Qatlamlar panelida hisoblangani */
  private gmapSheet(k: 'issiq' | 'hand' | 'twi'): SheetCtx['gmap'] {
    const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
    const out = (d: { pts: XY[]; cols: number[]; cell: number; info: MapInfo }, stale = false) =>
      ({ pts: d.pts, cols: d.cols.map(hex), cell: d.cell, title: d.info.title, legend: d.info.bins.map(b => [hex(b.color), b.label] as [string, string]), stats: d.info.stats, note: d.info.note, stale });
    if (k === 'issiq') {
      const H = this.heatCache; if (!H) return { err: 'Yuza qizishi hisoblanmagan — Qatlamlar → Yer sathi xaritasi → Yuza qizishi' };
      const doc = this.store.doc; return out(H, H.buildings !== doc.buildings || H.streets !== doc.streets);
    }
    try { return out(this.hydroData(k)); } catch { return { err: 'Relyef yuklanmagan — 1-qadamda atrofni yuklang (relyef qatlami bilan)' }; }
  }

  private frameId = 'erkin';
  private frameWatch = false;
  private camPop(): HTMLElement {
    const sc = this.scene, doc = this.store.doc;
    const name = h('input', { class: 'input', type: 'text', placeholder: `${tr('Koʻrinish')} ${doc.views.length + 1}`, id: 'vName', 'aria-label': tr('Koʻrinish nomi') }) as HTMLInputElement;
    const save = () => {
      const v = { id: uid('v'), name: name.value.trim() || `${tr('Koʻrinish')} ${doc.views.length + 1}`, frame: this.frameId, ...sc.getCamera() };
      this.run(() => this.store.dispatch({ type: 'addView', view: v })); this.refreshPop();
    };
    name.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
    const vname = (m: string) => tr(m === 'persp' ? 'Persp' : m === 'axo' ? 'Akso' : 'Reja');
    const CAM = '<path d="M4 8h3l2-3h6l2 3h3v11H4zM12 10.5a3 3 0 1 0 0 6a3 3 0 1 0 0-6"/>';
    return h('div', { class: 'popbody' },
      h('div', { class: 'glabel' }, h('span', {}, tr('Obyektiv (perspektiva)'))),
      h('div', { class: 'seg sm', id: 'lensSeg' }, ...LENSES.map((mm, i) => h('button', { 'data-lens': mm, 'aria-pressed': sc.lens === mm, onclick: () => { sc.setLens(mm); this.refreshPop(); } }, i === LENSES.length - 1 ? `${mm} mm` : String(mm)))),
      h('button', { class: 'btn btn-sm btn-block', id: 'eyeLvl', title: tr('Piyoda koʻzi: yerdan 1,6 m'), onclick: () => { sc.eyeLevel(); this.el.seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === 'persp'))); } }, ...icl('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6"/>', tr('Koʻz sathi (1,6 m)'))),
      h('div', { class: 'group' }, h('div', { class: 'li' }, h('span', { class: 'k' }, tr('2 nuqtali perspektiva'), h('span', { class: 'sub' }, tr('vertikallar tik'))),
        sw({ id: 'twoPt', label: tr('2 nuqtali perspektiva'), on: sc.twoPoint, onchange: v => { if (v && sc.view !== 'persp') this.setView('persp'); sc.setTwoPoint(v); } }))),
      h('div', { class: 'glabel' }, h('span', {}, tr('Kadr'))),
      h('div', { class: 'tiles c4', id: 'frameSeg' }, ...FRAMES.map(f => h('button', { class: 'tile', 'data-frame': f.id, 'aria-pressed': this.frameId === f.id, onclick: () => { this.frameId = f.id; this.syncFrame(); this.refreshPop(); } }, h('span', {}, tr(f.name))))),
      h('div', { class: 'glabel' }, h('span', {}, tr('Saqlangan koʻrinishlar'))),
      doc.views.length ? h('div', { class: 'group views' }, ...doc.views.map(v => h('div', { class: 'li' },
        h('button', { class: 'vgo', 'data-view-id': v.id, onclick: () => { sc.setCamera(v); this.frameId = v.frame; this.syncFrame(); this.el.seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === v.mode))); this.refreshPop(); } },
          svgIcon(CAM), h('span', { class: 'k' }, v.name, h('span', { class: 'sub' }, `${vname(v.mode)}${v.mode === 'persp' ? ` · ${v.lens} mm${v.twoPoint ? ` · ${tr('2 nuqta')}` : ''}` : ''} · ${tr(FRAMES.find(f => f.id === v.frame)?.name ?? 'Erkin')}`))),
        h('button', { class: 'btn icon-btn btn-sm btn-ghost', 'data-view-ren': v.id, title: tr('Renderga yuborish'), 'aria-label': `${v.name} — ${tr('Renderga yuborish')}`, onclick: () => { this.closePop(); void this.viewToRender(v); } }, svgIcon(REN_IC)),
        h('button', { class: 'btn icon-btn btn-sm btn-ghost', title: tr('Oʻchirish'), 'aria-label': `${v.name} — ${tr('oʻchirish')}`, onclick: () => { this.run(() => this.store.dispatch({ type: 'removeView', id: v.id })); this.refreshPop(); } }, svgIcon(IC.trash))))) : h('span', { class: 't-small' }, tr('Hali yoʻq. Kamerani joylang va saqlang — loyiha bilan birga saqlanadi.')),
      h('div', { class: 'row', style: 'gap:6px' }, name, h('button', { class: 'btn btn-primary', id: 'vSave', onclick: save }, tr('Saqlash'))),
      h('button', { class: 'btn btn-block', id: 'shotFrame', onclick: () => download(`${safe(doc.name)}_kadr.png`, sc.snapshot(FRAMES.find(f => f.id === this.frameId)?.r ?? 0)) }, ...icl('<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 8.5h.01"/>', tr('Kadrdagi rasm (PNG)'))));
  }
  /** 05.12 (egasi): saqlangan rakurs (yoki joriy koʻrinish) → Render studiyasi asos rasmi. Kadr nisbati rakursnikidan */
  private async viewToRender(v?: Project['views'][number]): Promise<void> {
    const sc = this.scene, doc = this.store.doc;
    if (v) { sc.setCamera(v); this.frameId = v.frame; this.syncFrame(); this.el.seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === v.mode))); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }
    try {
      const kadr = sc.joriyKadr(FRAMES.find(f => f.id === this.frameId)?.r ?? 0), { sendToRender } = await import('../render/inbox');
      await this.saver.flush().catch(() => undefined);
      zanjirYoz(doc.id, { tur: 'kadr', dan: 'mr', ga: 'ren', nom: v ? v.name : tr('Joriy koʻrinish'), obj: v?.id ?? 'joriy', payload: { updated: doc.updated, view: v?.id } });
      await sendToRender({ name: v ? `${doc.name} · ${v.name}` : doc.name, from: 'mr', subj: 'reja', ...kadr }, svcHref('./render.html', doc.id));
    } catch (e) { toast(`Render: ${(e as Error).message}`); }
  }
  /**
   * 16.12 (egasi, «Avtomat rakurslar»): sahnadan 6 kanon kadr (scene/rakurslar.ts) → tasma oynasi (ui/rakurswin.ts) → Render toʻplami.
   * Har kadr — alohida asos rasm, oʻz prompti (hint: kadr turi, balkonda old plan) va faktlari (qavatlar) bilan.
   */
  private async rakursToplam(): Promise<void> {
    const sc = this.scene, doc = this.store.doc;
    if (!doc.buildings.some(b => b.floors > 0)) { toast(tr('Avval binolar kerak — «Hajmlar» qadamida yarating.')); return; }
    const { openRakursWin, rkItem } = await import('./rakurswin');
    const shots = sc.rakursKadrlari(16 / 9, true);
    if (!shots.length) { toast(tr('Rakurslar olinmadi')); return; }
    openRakursWin({
      items: shots.map(x => rkItem(x.cam, x.img)), coins: 2,
      current: () => ({ id: 'joriy', nom: tr('Joriy koʻrinish'), sub: `${sc.lens} mm`, ...sc.joriyKadr(16 / 9) }),
      onSend: async sel => {
        const { sendSetToRender } = await import('../render/inbox');
        await this.saver.flush().catch(() => undefined);
        zanjirYoz(doc.id, { tur: 'kadr', dan: 'mr', ga: 'ren', nom: tr('Rakurslar toʻplami'), obj: 'toplam', payload: { updated: doc.updated, n: sel.length } });
        await sendSetToRender(sel.map(x => ({ name: `${doc.name} · ${x.nom}`, from: 'mr' as const, subj: 'reja' as const, img: x.img, ...(x.hint ? { hint: x.hint } : {}), ...(x.sty ? { sty: x.sty } : {}), ...(x.facts && Object.keys(x.facts).length ? { facts: x.facts } : {}) })), svcHref('./render.html', doc.id));
      },
    });
  }
  /** «Render» (yuqoridagi nuqta, «Master reja ▾» menyusi, Eksport qadami): rakurslar roʻyxati (har biri — kadr nomi va turi), «Joriy koʻrinish» va «Rakurslar toʻplami» */
  private renPick(from: Element): void {
    const doc = this.store.doc, r = from.getBoundingClientRect(); this.closePop();
    const vname = (m: string) => tr(m === 'persp' ? 'Persp' : m === 'axo' ? 'Akso' : 'Reja');
    const p = h('div', { class: 'pop', 'data-for': 'renPick', role: 'dialog', 'aria-label': tr('Renderga qaysi rakurs?') },
      h('div', { class: 'popbody', id: 'renPick' },
        h('div', { class: 'glabel' }, h('span', {}, tr('Renderga qaysi rakurs?'))),
        // 16.12 (egasi: tungi rejimda oq fonda oq yozuv): elementlar menyu uslubida (.menu-col .mi — mavzu ranglari bilan)
        h('div', { class: 'col menu-col' }, ...doc.views.map(v => h('button', { type: 'button', class: 'mi', 'data-ren-view': v.id, onclick: () => { this.closePop(); void this.viewToRender(v); } },
          h('b', {}, v.name), h('span', {}, `${vname(v.mode)}${v.mode === 'persp' ? ` · ${v.lens} mm` : ''} · ${tr(FRAMES.find(f => f.id === v.frame)?.name ?? 'Erkin')}`))),
          // 19.12 (desktop): Render oynasini shu loyiha bilan, kadrsiz ochish — faqat desktopda (saytdagi tanlov oʻzgarmaydi)
          isDesktop() ? h('button', { type: 'button', class: 'mi', 'data-ren-view': 'oyna', onclick: () => { this.closePop(); void this.saver.flush().finally(() => openSvc('ren', svcHref('./render.html', doc.id))); } }, h('b', {}, tr('Render oynasini ochish')), h('span', {}, tr('kadrsiz, shu loyiha bilan'))) : '',
          h('button', { type: 'button', class: 'mi', 'data-ren-view': '', onclick: () => { this.closePop(); void this.viewToRender(); } }, h('b', {}, tr('Joriy koʻrinish')), h('span', {}, tr('sahnada hozir koʻringani'))),
          // 16.12 (egasi): sahnadan 6 kanon kamera — kadrlar tasmasi → Render «Rakurslar toʻplami»
          h('button', { type: 'button', class: 'mi', 'data-ren-view': 'toplam', onclick: () => { this.closePop(); void this.rakursToplam(); } }, h('b', {}, `${tr('Rakurslar toʻplami')} · ${tf('${n} kadr', { n: 6 })}`), h('span', {}, tr('koʻcha, hovli, balkon, fasad detali, dron, qush parvozi — avtomat'))))));
    p.addEventListener('click', ev => ev.stopPropagation());
    p.style.width = '320px'; p.style.padding = '8px';
    p.style.maxHeight = 'calc(100dvh - 16px)'; p.style.overflowY = 'auto'; p.style.left = `${Math.max(8, Math.min(window.innerWidth - 330, r.left))}px`;
    document.body.append(p); this.pop = p;
    p.style.top = `${Math.max(8, Math.min(r.bottom + 6, window.innerHeight - p.offsetHeight - 8))}px`;   // eksport tugmasi panel pastida — oyna ekrandan chiqib ketmasin
    const off = (ev: MouseEvent) => { if (!ev.isTrusted) return; this.closePop(); document.removeEventListener('click', off); };
    setTimeout(() => { if (this.pop === p) { document.addEventListener('click', off); this.popOff = () => document.removeEventListener('click', off); } }, 0);
  }
  /** kadr chegarasi sahna ustida (tashqarisi xiralashgan) */
  private syncFrame(): void {
    const r = FRAMES.find(f => f.id === this.frameId)?.r ?? 0;
    let el = this.el.scene.querySelector<HTMLDivElement>('.frame');
    if (!r) { el?.remove(); return; }
    if (!el) { el = h('div', { class: 'frame', 'aria-hidden': 'true' }); this.el.scene.append(el); if (!this.frameWatch) { this.frameWatch = true; window.addEventListener('resize', () => this.syncFrame()); } }
    const q = this.scene.frameRect(r); Object.assign(el.style, { left: `${q.x}px`, top: `${q.y}px`, width: `${q.w}px`, height: `${q.h}px` });
  }

  /* ---------- koʻp tanlov: Shift + bosish / Shift + ramka; Delete — oʻchirish ---------- */
  /** b — loyiha binolari, c — atrofdagi (OSM) binolar, r — atrofdagi (OSM) yoʻllar va piyoda yoʻlaklari */
  private marked: { b: string[]; c: number[]; r: number[] } = { b: [], c: [], r: [] };
  private setMarked(b: string[], c: number[], doc = this.store.doc, r: number[] = []): void {
    this.marked = { b: [...new Set(b)], c: [...new Set(c)], r: [...new Set(r)] };
    const fr = frame(doc.origin), rs = new Set(this.marked.r);
    const roads = (this.ctxRoads()).filter(x => rs.has(x.id)).map(x => ({ pts: x.pts.map(fr.toLocal), w: x.w }));
    this.scene.setMarked(doc, this.marked.b, this.marked.c, roads); this.buyruq?.tanlov();
    const n = this.marked.b.length + this.marked.c.length + this.marked.r.length;
    if (!this.tool) {
      this.el.hint.hidden = !n;
      if (n) {
        const parts = [...(this.marked.c.length ? [tf('atrofdagi binolar — ${c}', { c: this.marked.c.length })] : []), ...(this.marked.r.length ? [tf('yoʻllar — ${r}', { r: this.marked.r.length })] : [])];
        this.el.hint.textContent = `${tf('Tanlandi: ${n} ta', { n })}${parts.length ? ` (${parts.join(', ')})` : ''} · ${tr('Delete — oʻchirish · Shift + bosish yoki Shift + ramka — qoʻshish · Esc — bekor')}`;
      }
    }
  }
  /** Ekran nuqtasidagi atrof (OSM) yoʻli: avtomobil yoʻli, trotuar, piyoda yoʻlagi (loyihaga olingan va olib tashlanganlar — yoʻq) */
  private osmRoadAt(p: XY): number | null {
    const doc = this.store.doc, fr = frame(doc.origin), b = this.ctxMgr.current; if (!b) return null;
    const skip = new Set([...doc.streets.map(x => x.osm), ...(doc.removedRoads ?? [])]);
    const v = this.scene.viewExtent(), mpp = 2 * v.r / Math.max(1, this.el.scene.clientWidth), extra = Math.max(2, 7 * mpp);
    let best: number | null = null, bd = Infinity;
    for (const r of this.ctxRoads()) {
      if (skip.has(r.id)) continue;
      const a = r.pts.map(fr.toLocal);
      for (let i = 1; i < a.length; i++) {
        const u = a[i - 1], w = a[i], dx = w[0] - u[0], dy = w[1] - u[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / L2));
        const dd = Math.hypot(u[0] + t * dx - p[0], u[1] + t * dy - p[1]) - r.w / 2;
        if (dd <= extra && dd < bd) { bd = dd; best = r.id; }
      }
    }
    return best;
  }
  private deleteMarked(): void {
    const { b, c, r } = this.marked; if (!b.length && !c.length && !r.length) return;
    if (b.length || c.length) this.run(() => this.store.dispatch({ type: 'deleteSelection', ids: b, ctx: c, at: this.ctxCentres(c) }));
    if (r.length) this.run(() => this.store.dispatch({ type: 'setRemovedRoads', ids: [...(this.store.doc.removedRoads ?? []), ...r] }));
    this.setMarked([], []);
    if (c.length) toast(`${c.length} ta atrof binosi olib tashlandi — «Hudud» qadamida yoki oʻng tugma menyusida qaytariladi`);
    if (r.length) toast(tf('${n} ta yoʻl olib tashlandi — «Koʻchalar» qadamida qaytariladi · Ctrl+Z — bekor qilish', { n: r.length }));
  }
  private restoreRemoved(): void { this.run(() => this.store.dispatch({ type: 'setRemoved', removed: [] })); }

  /* ---------- foydalanuvchi qatlami obyektlari: bosib tanlash va alohida rang berish ---------- */
  /** tanlangan obyektlar — bitta qatlamdan (Shift + bosish / Shift + ramka — qoʻshish) */
  private ulSel: { layer: string; fids: number[] } = { layer: '', fids: [] };
  private setUlSel(layer: string, fids: number[]): void {
    const u = [...new Set(fids)];
    this.ulSel = u.length ? { layer, fids: u } : { layer: '', fids: [] };
    this.scene.setUserSelection(this.ulSel.layer || null, this.ulSel.fids);
    this.renderUlCard();
  }
  /** Shift + bosish: tanlovga qoʻshish / olib tashlash (boshqa qatlam obyekti — yangi tanlov) */
  private toggleUlSel(hit: { layer: string; fid: number }): void {
    if (this.ulSel.layer && this.ulSel.layer !== hit.layer) { this.setUlSel(hit.layer, [hit.fid]); return; }
    const f = this.ulSel.fids; this.setUlSel(hit.layer, f.includes(hit.fid) ? f.filter(x => x !== hit.fid) : [...f, hit.fid]);
  }
  private ulColor(color: number | null): void {
    const { layer, fids } = this.ulSel; if (!layer || !fids.length) return;
    const m = this.store.doc.userLayers?.find(x => x.id === layer); if (!m) return;
    const overrides = withOverrides(m.overrides, fids, color);
    this.run(() => this.store.dispatch({ type: 'updateUserLayer', id: layer, patch: { overrides: overrides ?? {} } }));
    this.renderUlCard();
  }
  /** Tanlangan obyekt(lar) kartasi: qatlam, xususiyatlari, rang, tiklash */
  private renderUlCard(): void {
    const el = this.el.ulcard; if (!el) return;
    const { layer, fids } = this.ulSel, m = this.store.doc.userLayers?.find(x => x.id === layer), data = m ? this.ul.data.get(m.id) : undefined;
    if (!m || !data || !fids.length) { el.hidden = true; el.replaceChildren(); closeColor(true); return; }
    const one = fids.length === 1 ? data[fids[0]] : null, kind = UL_KINDS.find(k => k.id === m.kind)!;
    const col = featureColor(m, data[fids[0]], fids[0]), hx = '#' + col.toString(16).padStart(6, '0');
    const own = fids.filter(i => m.overrides?.[i] != null).length;
    const sw = h('button', { class: 'ulsw big', type: 'button', id: 'ulSelColor', title: tr('Rang tanlash'), 'aria-label': tr('Rang tanlash') }, h('i', { style: `background:${hx}` }));
    sw.addEventListener('click', () => openColor(sw, hx, { title: tr('Obyekt rangi'), onChange: v => { (sw.firstChild as HTMLElement).style.background = v; }, onDone: v => this.ulColor(parseInt(v.slice(1), 16)), onCancel: v => { (sw.firstChild as HTMLElement).style.background = v; } }));
    // 09.12: kadastr uchastkasi — oʻqiladigan pasport (turi, maydon, tuman, mahalla; maqsad — sarlavhada, toifa — izohda)
    const kd = isKadastrLayer(m), KDL: Record<string, string> = { turi: 'Turi', maydon_m2: 'Maydon, m²', tuman: 'Tuman', mahalla: 'Mahalla' };
    const props = !one ? [] : kd ? Object.keys(KDL).filter(k => one.p[k] != null && one.p[k] !== '').map(k => [tr(KDL[k]), one.p[k]] as [string, string | number | null])
      : Object.entries(one.p).filter(([k, v]) => v != null && v !== '' && !/^(guid|id)$/i.test(k)).slice(0, 8);
    el.replaceChildren(
      h('div', { class: 'row', style: 'justify-content:space-between;align-items:center;gap:10px' },
        h('b', {}, one ? (kd && one.p.maqsad ? String(one.p.maqsad) : m.nameField && one.p[m.nameField] ? String(one.p[m.nameField]) : tf('Obyekt #${n}', { n: fids[0] + 1 })) : kd ? tf('${n} uchastka', { n: fids.length }) : tf('${n} ta obyekt', { n: fids.length })),
        h('button', { class: 'ib', type: 'button', title: tr('Yopish (Esc)'), 'aria-label': tr('Yopish (Esc)'), onclick: () => this.setUlSel('', []) }, svgIcon(IC.x))),
      h('span', { class: 't-small' }, kd ? (one?.p.toifa ? `${String(one.p.toifa)} · ` : '') + `${KADASTR_SITE}` : `${m.name} · ${tr(kind.name)}`),
      props.length ? h('div', { class: 'ulprops', style: kd ? 'grid-template-columns:1fr' : '' }, ...props.map(([k, v]) => h('div', kd ? { style: 'display:flex;justify-content:space-between;gap:12px' } : {}, h('span', { class: 'k' }, k), h('span', kd ? { style: 'text-align:right' } : {}, typeof v === 'number' ? fmt(v) : String(v))))) : '',
      h('div', { class: 'row', style: 'gap:8px;align-items:center' }, sw, h('span', { class: 't-small' }, own ? (fids.length === 1 ? tr('Alohida rang') : tf('Alohida rang — ${n} ta', { n: own })) : tr('Toifa / qatlam rangi')),
        own ? h('button', { class: 'btn btn-ghost btn-sm', id: 'ulSelReset', onclick: () => this.ulColor(null) }, tr('Rangni tiklash')) : ''),
      isKadastrLayer(m) ? h('button', { class: 'btn btn-sm btn-primary', id: 'kdToSite', onclick: () => this.kdToSite() }, tr('Loyiha chegarasi qilib olish')) : '',
      h('span', { class: 't-small' }, tr('Shift + bosish yoki Shift + ramka — tanlovga qoʻshish · Esc — bekor')));
    el.hidden = false;
  }

  /** 09.12: tanlangan kadastr uchastka(lar)i → loyiha chegarasi. Bir nechta tutash uchastka — birlashtiriladi; tutash boʻlmasa — eng kattasi */
  private kdToSite(): void {
    const { layer, fids } = this.ulSel, data = this.ul.data.get(layer); if (!data || !fids.length) return;
    const fs = fids.map(i => data[i]).filter(Boolean);
    let ring = kdRing(fs);
    if (fs.length > 1) {
      try {
        const fr = frame(this.store.doc.origin), loc = (r: LngLat[]) => [[...r, r[0]].map(q => fr.toLocal(q) as [number, number])];
        const u = polygonClipping.union(...fs.flatMap(f => (f.polys ?? []).map(p => loc(p[0]))) as [[[number, number][]]]);
        if (u.length === 1) ring = u[0][0].slice(0, -1).map(q => fr.toGeo(q as XY));
        else toast(tr('Uchastkalar tutash emas — eng kattasi olindi'));
      } catch { /* eng kattasi */ }
    }
    if (!ring) return;
    const had = !!this.store.doc.site?.rings[0]?.length;
    void this.putSite([ring], () => { this.setUlSel('', []); toast(tr(had ? 'Uchastka chegarasi kadastr boʻyicha almashtirildi (Ctrl+Z — qaytarish)' : 'Uchastka chegarasi kadastr boʻyicha qoʻyildi')); });
  }

  /* ---------- bino muharriri (tanlangan bino; har qadamda) ---------- */
  private inspTab: 'hajm' | 'qavat' = 'hajm';
  /** auto — devor ushlansa itariladi, tom ushlansa bino siljiydi; yoq — qulf (faqat tanlash); floor — qavat devori (terrasa/konsol) */
  private dragMode: 'auto' | 'yoq' | 'floor' = 'auto';
  private tierInset = 3;
  private tierEdge: number | null = null;
  /** bino tanlangan (parsellar, fasad va kvartiralar qadamidan tashqari) — chap panel bino muharririga aylanadi */
  /** bino inspektori faqat «Hajmlar» qadamida — boshqa qadamga oʻtilsa, oʻsha qadam oynasi koʻrinadi (ustma-ust qolmaydi) */
  private inspOn(): boolean { return !!this.sel && this.step.id === 'hajm' && this.store.doc.buildings.some(x => x.id === this.sel); }
  /** 22.12: toretslar — har yon devor holati, sababi va qoʻlda tanlash (core/ends.ts) */
  private toretsPanel(doc: Project, b: Project['buildings'][number], r: XY[], upd: (p: Partial<Omit<Project['buildings'][number], 'id'>>, key?: string) => void): Node[] {
    const es = withPN(projNorm(doc), () => endStates(doc)).get(b.id) ?? []; if (!es.length) return [];
    const ccw = signedArea(r) > 0, dir = (k: number) => { const a = r[k], q = r[(k + 1) % r.length], ox = (ccw ? 1 : -1) * (q[1] - a[1]), oy = (ccw ? -1 : 1) * (q[0] - a[0]); return tr(['shimol', 'shimoli-sharq', 'sharq', 'janubi-sharq', 'janub', 'janubi-gʻarb', 'gʻarb', 'shimoli-gʻarb'][Math.round(((Math.atan2(ox, oy) * 180 / Math.PI + 360) % 360) / 45) % 8]); };
    const why = (e: EndState) => e.why === 'tutash' ? tr(e.mavjud ? 'mavjud binoga tutash' : 'qoʻshni seksiyaga tutash') : [e.why === 'qolda' ? tr('qoʻlda') : e.why === 'navbat' ? tr('roʻparadagisi oynali') : '', e.d != null ? tf(e.mavjud ? 'mavjud binogacha ${d} m' : 'qoʻshnigacha ${d} m', { d: fmt(e.d, e.win && e.kam ? 2 : 1) }) : tr('oldi ochiq'), e.need && (!e.win || e.kam) ? tf(e.mavjud ? 'oynali boʻlishi uchun ${n} m' : 'ikkalasi oynali boʻlishi uchun ${n} m', { n: fmt(e.need, 1) }) : '', e.kam ? tr('masofa meʼyordan kam') : '', e.u && !e.win ? tr('qoʻshni vazifasi nomaʼlum') : '', e.g && !e.win ? tr('balandligi taxminiy') : ''].filter(Boolean).join(' · ');
    const set = (k: number, v: string) => { const { [k]: _x, ...rest } = b.ends ?? {}; void _x; const n = v === 'avto' ? rest : { ...rest, [k]: v as 'oynali' | 'oynasiz' }; upd({ ends: Object.keys(n).length ? n : undefined }); };
    return [h('div', { class: 'glabel' }, h('span', {}, tr('Toretslar (yon devorlar)'))),
      h('div', { class: 'group', id: 'iEnds' }, ...es.map(e => h('div', { class: 'li', style: 'flex-wrap:wrap;gap:6px', 'data-end': e.k, 'data-win': e.win ? 1 : 0 }, h('span', { class: 'k', style: 'flex:1 1 100%' }, `${dir(e.k)}: ${tr(e.win ? 'oynali' : 'oynasiz')}`, h('span', { class: 'sub', 'data-izohsiz': e.kam && projNorm(doc) === 'UA' }, why(e))),
        e.why === 'tutash' ? '' : h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Torets holati') }, ...([['avto', 'Avto'], ['oynali', 'Oynali'], ['oynasiz', 'Oynasiz']] as const).map(([v, t]) => h('button', { 'aria-pressed': (b.ends?.[e.k] ?? 'avto') === v, 'data-endset': v, onclick: () => set(e.k, v) }, tr(t)))))),
        es.some(e => !e.win) ? h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Oynasiz torets koʻrinishi')), h('div', { class: 'seg sm', role: 'group', id: 'iEndLook', 'aria-label': tr('Oynasiz torets koʻrinishi') }, ...END_LOOKS.map(x => h('button', { 'aria-pressed': (b.endLook ?? 'relyef') === x.id, 'data-endlook': x.id, onclick: () => upd({ endLook: x.id }) }, tr(x.name))))) : '')];
  }
  private renderInspector(): void {
    const doc = this.store.doc, b = doc.buildings.find(x => x.id === this.sel), el = this.el.panel;
    if (!b || !this.inspOn()) { if (this.scene.selFloor != null) this.scene.setSelFloor(null); if (!b) this.dragMode = 'auto'; this.syncBTools(); if (el.dataset.mode === 'bino') this.renderPanel(); return; }
    const fr = frame(doc.origin), r = b.footprint.map(fr.toLocal), u = useDef(b.use), s = doc.settings;
    const upd = (patch: Partial<Omit<typeof b, 'id'>>, key?: string) => this.run(() => this.store.dispatch({ type: 'updateBuilding', id: b.id, patch }, key));
    const row = (label: string, sub: string, ctl: Node) => h('div', { class: 'li' }, h('span', { class: 'k' }, label, sub ? h('span', { class: 'sub' }, sub) : ''), ctl);
    const kind = b.gen ? (({ burchak: 'Burchak seksiyasi', oddiy: 'Oddiy seksiya', qator: 'Qator seksiyasi', uy: 'Yakka uy', taunhaus: 'Taunhaus', villa: 'Villa', minora: 'Minora', stilobat: 'Stilobat' } as Record<string, string>)[b.gen.kind] ?? 'Seksiya') : 'Bino';
    const tabs = h('div', { class: 'seg', role: 'tablist' }, ...([['hajm', 'Hajm'], ['qavat', 'Qavatlar va terrasa']] as const).map(([k, t]) => h('button', { role: 'tab', 'aria-pressed': this.inspTab === k, 'data-itab': k, onclick: () => { this.inspTab = k; if (k !== 'qavat') this.scene.setSelFloor(null); this.renderInspector(); } }, tr(t))));
    const body = h('div', { class: 'body ibody' });
    const gfa = binoMaydoni(b, r), kk = gfa / (area(r) * b.floors || 1);
    const resNet = kk * area(r) * Math.max(0, b.floors - b.nonRes) * resShare(b.use, b.nonRes) * s.netToGross;
    const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
    { const ov = this.last?.d.streetOverlap.find(x => x.bid === b.id);
      if (ov) body.append(h('div', { class: 'note bad', id: 'ovNote' }, tf('Bino koʻcha koridoriga ${a} m² tushadi (qizil chiziqlar ichida).', { a: fmt(ov.area) }),
        h('button', { class: 'btn btn-sm', style: 'margin-top:6px;display:flex', id: 'ovPush', onclick: () => this.pushOutOfStreet(b.id) }, tr('Koʻchadan chiqarish')))); }
    if (this.inspTab === 'hajm') {
      const builds = USES.filter(x => x.build);
      // parsel funksiyasiga mos kelmaydigan funksiya oʻchiq (31.10): turar joy parselida ofis / mehmonxona yoʻq va aksincha
      const pu = (() => { const c: XY = [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length], bl = this.plan().blocks.find(q => pointIn(c, q.rings)); return bl?.use ?? null; })();
      const fn = h('div', { class: 'ugrp', id: 'iUse', role: 'group', 'aria-label': tr('Funksiya') }, h('div', {}, ...builds.map(x => { const ok = !pu || useCompatible(pu, x.id); return h('button', { class: 'uchip', 'data-use': x.id, 'aria-pressed': x.id === b.use, disabled: !ok && x.id !== b.use, title: ok ? x.name : tf('«${u}» parseliga mos emas', { u: tr(useDef(pu!).name) }), onclick: () => upd({ use: x.id as Use }) }, h('i', { style: `background:${hex(x.color)}` }), tr(USE_SHORT[x.id] ?? x.name)); })));
      // balandlik: qadamlar + kichik kesim (noturar — toʻq, turar — och)
      const z0 = b.z0 ?? 0, tot = z0 + b.floors, fh = 7, H = Math.max(60, Math.min(150, tot * fh + 4));
      const q = Math.min(fh, (H - 4) / Math.max(1, tot));
      const sec = Array.from({ length: tot }, (_, i) => { const y = H - 2 - (i + 1) * q, kind2 = i < z0 ? '#c9c3b8' : i - z0 < b.nonRes ? '#8d877d' : '#e3d7bd'; return `<rect x="${i < z0 ? 4 : 14}" y="${y + 0.5}" width="${i < z0 ? 56 : 36}" height="${q - 1}" rx="1.5" fill="${kind2}"/>`; }).join('');
      const kpi = (v: string, t: string) => h('div', { class: 'group flat', style: 'padding:9px 12px' }, h('div', { class: 'kpi' }, h('b', { style: 'font-size:17px' }, v), h('span', {}, tr(t))));
      body.append(
        h('div', { class: 'glabel' }, h('span', {}, tr('Funksiya')), h('span', {}, tf('${n} ta — bino boʻladiganlari', { n: builds.length }))), fn,
        h('div', { class: 'glabel' }, h('span', {}, tr('Balandlik'))),
        h('div', { class: 'hrow' },
          h('div', { class: 'group grow' },
            row(tr('Qavatlar'), '1–60', stepper({ id: 'iFloors', label: tr('Qavatlar'), min: 1, max: 60, step: 1, value: b.floors, onchange: v => upd({ floors: v }, 'fl-' + b.id) })),
            // 04.11 (egasi: tahlil varaqlari — qurilish navbati): binoning navbati (1–5)
            row(tr('Qurilish navbati'), tr('«Qurilish navbati» varagʻi'), h('div', { class: 'seg sm', role: 'group', id: 'iStage', 'aria-label': tr('Qurilish navbati') }, ...[1, 2, 3, 4, 5].map(n => h('button', { 'aria-pressed': (b.stage ?? 1) === n, 'data-stage': n, onclick: () => upd({ stage: n === 1 ? undefined : n }) }, String(n))))),
            u.res > 0 ? row(tr('Noturar (pastda)'), `0–${Math.max(0, b.floors - 1)}`, stepper({ id: 'iNonRes', label: tr('Noturar (pastda)'), min: 0, max: Math.max(0, b.floors - 1), step: 1, value: b.nonRes, onchange: v => upd({ nonRes: v }, 'nr-' + b.id) })) : '',
            // 05.12 (egasi): noturar qavat — butun qavat savdo, koʻcha tomoni savdo + hovli tomoni yordamchi, yoki faqat yordamchi xonalar (turargoh talabi shunga koʻra)
            b.use === 'turar' && b.nonRes >= 1 && !b.mtm ? row(tr('Noturar qavat'), '', dropdown({ id: 'iGround', 'aria-label': tr('Noturar qavat'), onchange: v => upd({ ground: v === 'yarim' || v === 'yordamchi' ? v : undefined }) },
              [{ value: '', label: tr('Butun qavat — savdo va xizmat'), selected: !b.ground }, { value: 'yarim', label: tr('Koʻcha tomoni savdo, hovli tomoni yordamchi'), selected: b.ground === 'yarim' }, { value: 'yordamchi', label: tr('Yordamchi xonalar (kladovka, kolyaska, kir yuvish)'), selected: b.ground === 'yordamchi' }])) : '',
            // 04.11 (egasi): 1-qavat balandligi har bir binoda (qoʻlda chizilgan turar joy uyida ham) — shu binoga yoziladi; stilobat ustidagi seksiyada — loyiha sozlamasi
            !(b.z0 ?? 0) && !b.hall ? row(`${tr('1-qavat balandligi')}, m`, tr(b.gh != null ? 'shu bino' : 'loyiha boʻyicha'), stepper({ id: 'iGroundH', label: tr('1-qavat balandligi'), min: 2.7, max: 7.5, step: 0.1, value: Math.round(bLevels(this.store.doc.settings, b).fh1 * 10) / 10, onchange: v => upd({ gh: Math.round(v * 10) / 10 }, 'gh-' + b.id) }))
            : (b.z0 ?? 0) > 0 ? row(`${tr('1-qavat balandligi')}, m`, tr('loyiha boʻyicha'), stepper({ id: 'iGroundH', label: tr('1-qavat balandligi'), min: 2.7, max: 7.5, step: 0.1, value: Math.round(groundH(this.store.doc.settings) * 10) / 10, onchange: v => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { groundH: Math.round(v * 10) / 10 } }, 'gh')) })) : '',
            (b.nonRes ?? 0) >= 1 && !(b.z0 ?? 0) ? (() => { const fh1 = bLevels(this.store.doc.settings, b).fh1, sp = antresolSplit(fh1);
              return h('div', { class: 'li', id: 'iAntRow' }, h('span', { class: 'k' }, tr('Antresol (ijarachi uchun)'), h('span', { class: 'sub', id: 'iAntSub' }, sp ? tf('≈ ${a} m² · ostida ${lo} m, ustida ${hi} m', { a: fmt(area(r) * ANTRESOL_SHARE), lo: fmt(sp.lo, 1), hi: fmt(sp.hi, 1) }) : tf('1-qavat ≥ ${m} m boʻlsin (hozir ${h} m)', { m: fmt(ANTRESOL_MIN_H, 1), h: fmt(fh1, 1) }))), sw({ id: 'iAnt', label: tr('Antresol (ijarachi uchun)'), on: b.antresol !== false && !!sp, disabled: !sp, onchange: v => upd({ antresol: v }) })); })() : '',
            u.res > 0 && b.nonRes >= 1 && b.floors >= 3 ? h('div', { class: 'li' }, h('span', { class: 'k' }, tr('1-qavatda MTM'), b.mtm ? h('span', { class: 'sub', id: 'iMtmSub' }, this.normSet() === 'UA' ? `${tr('alohida uchastka kerak')} (ДБН Б.2.2-12:2019, п. 6.1.9.2)` : tf('≈ ${n} oʻrin · uchastka 29 m²/oʻrin (543-band)', { n: builtInMtm(area(r)) })) : ''), sw({ id: 'iMtm', label: tr('1-qavatda MTM'), on: !!b.mtm, onchange: v => upd({ mtm: v || undefined }) })) : '',
            isPodium(b) ? h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Choklar sxemasi'), h('span', { class: 'sub' }, tr('antiseysmik chok + yongʻinga qarshi devor (ShNQ 2.01.02-04, 6.16)'))), sw({ id: 'iJoint', label: tr('Choklar sxemasi'), on: !!b.joint, onchange: v => upd({ joint: v || undefined }) }))
            : (r.length >= 5 && !blockShape(r).rect) || (() => { const lm = lenLimit(this.store.doc.settings.construct ?? 'monolit', this.store.doc.settings.seismic, this.normSet()); return lm != null && blockShape(r).len > lm; })() ? h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Antiseysmik chok'), h('span', { class: 'sub' }, this.normSet() === 'UA' ? tr('uzun bino — boʻlmalarga (ДБН В.1.1-12:2025, Г.1.3)') : tr('ichki burchakdan boʻlmalarga (QMQ 2.01.03-19, 3.1.3)'))), sw({ id: 'iJoint', label: tr('Antiseysmik chok'), on: !!b.joint, onchange: v => upd({ joint: v || undefined }) })) : '',
            row(tr('Stilobat ustida'), '0–10', stepper({ id: 'iZ0', label: tr('Stilobat ustida'), min: 0, max: 10, step: 1, value: z0, onchange: v => upd({ z0: v || undefined }, 'z0-' + b.id) }))),
          h('div', { class: 'msec', 'aria-hidden': 'true', html: `<svg viewBox="0 0 64 ${H}" width="40" height="${H * 40 / 64}" preserveAspectRatio="none">${sec}<path d="M0 ${H - 1}H64" stroke="currentColor" stroke-width="2"/></svg>` })),
        h('span', { class: 't-small', id: 'bldEditHint' }, tr('Xaritada: tom ustidagi toʻq sariq tutqich — qavatlar; burchak tutqichlari — oyoq izi.')),
        h('div', { class: 'glabel' }, h('span', {}, tr('Sichqoncha bilan'))),
        h('span', { class: 't-small', id: 'dragHint' }, tr(this.qulfli(b) ? 'Bino qulflangan: oʻlchami, shakli va qavatlari oʻzgarmaydi. Oʻzgartirish uchun qulfni oching.' : this.dragMode === 'yoq' ? 'Tahrir qulflangan — sahnadagi asboblar panelida qulfni oching.' : 'Devorni torting — devor parallel suriladi, oʻlcham yozuvda koʻrinadi; tortish paytida yoki keyin raqam yozib Enter — aniq oʻlcham. Tomni torting — bino siljiydi va 1,5 m ichida qoʻshni bino devoriga yopishadi (Alt — yopishmasdan). Burchak nuqtasi — shaklni oʻzgartiradi; Alt + oʻrtadagi nuqta — yangi burchak.')),
        ...this.toretsPanel(doc, b, r, upd),
        h('div', { class: 'glabel' }, h('span', {}, tr('Natija'))),
        h('div', { class: 'row2' },
          kpi(`${fmt(gfa)} m²`, 'GFA'), kpi(`${fmt(bLevels(s, b).top, 1)} m`, 'Balandlik'),
          bkXonadon(b, r) ? kpi(fmt(bkXonadon(b, r)!), 'Kvartiralar') : kpi(u.res > 0 && s.aptNet > 0 ? `≈ ${fmt(resNet / s.aptNet)}` : '—', 'Kvartiralar'), kpi(this.normSet() === 'UA' ? (u.res > 0 ? `≈ ${fmt(uaPeople(this.store.doc)(b))}` : '—') : u.res > 0 && s.m2PerPerson > 0 ? `≈ ${fmt(resNet / s.m2PerPerson)}` : '—', 'Aholi')));
    } else {
      const f = Math.min(this.scene.selFloor ?? b.floors, b.floors);
      if (this.scene.selFloor !== f) this.scene.setSelFloor(f);
      const floors = h('div', { class: 'floors', id: 'iFloorList' }, ...Array.from({ length: b.floors }, (_, i) => b.floors - i).map(n => h('button', { class: `btn btn-sm${n <= b.nonRes ? ' nr' : ''}`, 'aria-pressed': n === f, 'data-floor': n, onclick: () => { this.scene.setSelFloor(n); this.renderInspector(); } }, String((b.z0 ?? 0) + n))));
      const ins = h('input', { class: 'input', type: 'number', min: 0.5, max: 12, step: 0.5, value: this.tierInset, id: 'tInset', 'aria-label': tr('Cheginish') }) as HTMLInputElement;
      ins.onchange = () => { this.tierInset = Math.max(0.5, Number(ins.value) || 3); };
      const n = r.length, az = (k: number) => { const a = r[k], q = r[(k + 1) % n], ccw = signedArea(r) > 0, ox = (ccw ? 1 : -1) * (q[1] - a[1]), oy = (ccw ? -1 : 1) * (q[0] - a[0]); return ((Math.atan2(ox, oy) * 180 / Math.PI) + 360) % 360; };
      const side = (a: number) => tr(['shimol', 'shimoli-sharq', 'sharq', 'janubi-sharq', 'janub', 'janubi-gʻarb', 'gʻarb', 'shimoli-gʻarb'][Math.round(a / 45) % 8]);
      const edgeSel = dropdown({ id: 'tEdge', 'aria-label': tr('Tomon'), onchange: v => { this.tierEdge = v === '' ? null : Number(v); } },
        [{ value: '', label: tr('Barcha tomondan'), selected: this.tierEdge == null }, ...r.map((_, k) => ({ value: String(k), label: `${k + 1}-${tr('devor')} · ${side(az(k))} (${Math.round(Math.hypot(r[(k + 1) % n][0] - r[k][0], r[(k + 1) % n][1] - r[k][1]))} m)`, selected: this.tierEdge === k }))]);
      const tiers = b.tiers ?? [];
      body.append(
        h('div', { class: 'row', style: 'align-items:flex-start;gap:10px' }, floors,
          h('div', { class: 'col grow' },
            h('div', {}, h('b', { id: 'iFloorT' }, tf('${n}-qavat', { n: (b.z0 ?? 0) + f })), h('div', { class: 't-small' }, `${tr(f <= b.nonRes ? 'noturar' : 'turar / asosiy')} · ${tr('PgUp / PgDn — qavat · sahnada qavatni bosing')}`)),
            h('button', { class: this.dragMode === 'floor' ? 'btn btn-sm btn-primary' : 'btn btn-sm', id: 'floorDrag', 'aria-pressed': this.dragMode === 'floor', title: tr('Binoda qavat devorini bosib torting: ichkariga — terrasa, tashqariga — konsol (shu qavatdan yuqorisi)'), onclick: () => { this.dragMode = this.dragMode === 'floor' ? 'auto' : 'floor'; this.renderInspector(); } }, ...icl(this.dragMode === 'floor' ? IC.check : '<path d="M8 5l-4 4 4 4M4 9h11a5 5 0 0 1 0 10h-3"/>', tr('Qavat devorini sudrash'))),
            h('div', { class: 'glabel' }, h('span', {}, tr('Shu qavatdan yuqorisi'))),
            h('div', { class: 'field' }, h('label', { for: 'tInset' }, tr('Cheginish')), h('span', { class: 'unit' }, ins, h('span', {}, 'm'))),
            h('div', { class: 'field' }, h('label', { for: 'tEdge' }, tr('Tomon')), edgeSel),
            h('button', { class: 'btn btn-primary btn-sm btn-block', id: 'tAdd', disabled: f < 2, onclick: () => upd({ tiers: [...tiers.filter(t => t.from !== f), { from: f, inset: this.tierInset, ...(this.tierEdge != null ? { edge: this.tierEdge } : {}) }] }) }, tr('Terrasa (cheginish)')),
            h('button', { class: 'btn btn-sm btn-block', id: 'tCut', disabled: f < 2, onclick: () => upd({ floors: f - 1 }) }, tr('Shu qavatdan yuqorisini olib tashlash')),
            h('button', { class: 'btn btn-sm btn-block', id: 'tNonRes', onclick: () => upd({ nonRes: Math.min(f, b.floors - 1) }) }, tr('Shu qavatgacha — noturar')))),
        tiers.length ? h('div', { class: 'group', id: 'tierList' }, ...[...tiers].sort((x, y) => x.from - y.from).map(t => h('div', { class: 'li' },
          h('span', { class: 'k' }, `${(b.z0 ?? 0) + t.from}-${tr('qavatdan')}: ${t.inset > 0 ? `${fmt(t.inset, 1)} m ${tr('ichkariga')}` : `${fmt(-t.inset, 1)} m ${tr('tashqariga')}`}`, h('span', { class: 'sub' }, t.edge != null ? `${t.edge + 1}-${tr('devor')}` : tr('barcha tomon'))),
          h('button', { class: 'btn icon-btn btn-sm btn-ghost', 'aria-label': tr('Oʻchirish'), title: tr('Oʻchirish'), onclick: () => upd({ tiers: tiers.filter(x => x !== t) }) }, svgIcon(IC.trash))))) : '',
        h('span', { class: 't-small' }, tr('Terrasalar umumiy maydon va aholi hisobiga kiradi. Kvartira rejasi har qavatning oʻz konturiga moslanadi.')));
    }
    const close = () => { this.sel = null; this.scene.select(null); this.dragMode = 'auto'; this.renderAll(); };
    const ids = doc.buildings.map(x => x.id), at = ids.indexOf(b.id);
    const go = (d: number) => { const id = ids[(at + d + ids.length) % ids.length]; this.sel = id; this.scene.select(id); this.renderAll(); };
    this.skrol.oldin(this.panelKalit(), `bino|${b.id}|${this.inspTab}`);
    el.dataset.mode = 'bino'; el.dataset.bid = b.id; el.dataset.itab = this.inspTab;
    const fas = STEPS.find(x => x.id === 'fasad')!;
    const ib = (label: string, icon: string, fn: () => void, id?: string) => h('button', { class: 'btn icon-btn btn-sm btn-ghost', 'aria-label': label, title: label, ...(id ? { id } : {}), onclick: fn }, svgIcon(icon));
    el.replaceChildren(
      h('header', { class: 'ihead' },
        h('div', { class: 'row inav', style: 'gap:2px' },
          h('button', { class: 'btn btn-sm btn-ghost', id: 'iBack', onclick: close }, ...icl('<path d="M15 6l-6 6 6 6"/>', `${this.step.n}-${tr('qadam')}: ${tr(this.step.title)}`)), h('span', { class: 'spacer' }),
          ib(tr('Oldingi bino'), '<path d="M15 6l-6 6 6 6"/>', () => go(-1)), h('span', { class: 't-small num' }, `${at + 1} / ${ids.length}`),
          ib(tr('Keyingi bino'), '<path d="M9 6l6 6-6 6"/>', () => go(1)),
          ib(tr('Yopish (Esc)'), IC.x, close)),
        h('div', {}, h('span', { class: 't-label' }, tr(kind)), h('h2', { class: 't-title' }, `${u.name} · ${(b.z0 ?? 0) + b.floors} ${tr('qavat')}`), h('div', { class: 't-small' }, `${tr('Dogʻ')} ${fmt(area(r))} m² · GFA ≈ ${fmt(gfa)} m²`)),
        !this.bkBor ? '' : ((nega: string | null) => h('button', { class: 'btn btn-block', id: 'iBinokor', 'data-svc': 'bin', disabled: !!nega, title: nega ? tr(nega) : tr('Fasad, reja va xonalar Binokorda tahrirlanadi, bino shu joyiga qaytadi'), onclick: (e: Event) => this.openBinokor(b.id, e.currentTarget as Element) }, h('i', { class: 'bl' }), tr('Binokorda ochish')))(this.bkNega(b)),
        b.bk && !this.bkli(b) && !this.bkNega(b) ? h('div', { class: 't-small', id: 'iBkEski' }, tr(this.bkBor ? 'Oʻlchami oʻzgargani uchun Binokorda yasalgan fasadi hozircha koʻrinmaydi. Binokorda ochib qaytaring, yangi oʻlchamga moslashadi.' : 'Oʻlchami oʻzgargani uchun Binokorda yasalgan fasadi hozircha koʻrinmaydi. Kompyuterda Binokorda ochib qaytarilsa, yangi oʻlchamga moslashadi.')) : '',
        tabs),
      body,
      h('footer', {},
        h('span', { class: 't-small grow' }, tr('Fasad va tom — alohida qadam')),
        h('button', { class: 'btn btn-primary btn-sm', id: 'iToFasad', onclick: () => { this.lookTarget = 'sel'; this.go(fas); } }, `${fas.n} · ${tr(fas.title)}`)));
    this.skrol.keyin();
    this.syncBTools();
  }

  /** Sahnadagi bino asboblari (dizayn «Hajm A»): siljitish, burish, nusxa, oʻchirish va qavatlar — sahna pastida, doimiy joyda */
  private syncBTools(): void {
    const doc = this.store.doc, b = this.sel ? doc.buildings.find(x => x.id === this.sel) : null, host = this.el.scene;
    let el = host.querySelector<HTMLDivElement>('.btools');
    if (!b || !this.inspOn() || this.tool) { el?.remove(); return; }
    const fr = frame(doc.origin), r = b.footprint.map(fr.toLocal);
    const upd = (patch: Partial<Omit<typeof b, 'id'>>, key?: string) => this.run(() => this.store.dispatch({ type: 'updateBuilding', id: b.id, patch }, key));
    // tugma bosilgan paytdagi joriy oyoq izi (asboblar paneli qayta yaratilmaydi — eski nusxa ishlatilmasin)
    const live = (): { fr: ReturnType<typeof frame>; r: XY[]; c: XY } | null => { const d = this.store.doc, x = d.buildings.find(q => q.id === b.id); if (!x) return null; const f2 = frame(d.origin), r2 = x.footprint.map(f2.toLocal); return { fr: f2, r: r2, c: centroid(r2) }; };
    const moveBy = (dx: number, dy: number) => { const L = live(); if (L) upd({ footprint: L.r.map(p => L.fr.toGeo([p[0] + dx, p[1] + dy])) }, 'mv-' + b.id); };
    const rot = (deg: number) => { const L = live(); if (!L) return; const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), c2 = L.c; upd({ footprint: L.r.map(p => L.fr.toGeo([c2[0] + (p[0] - c2[0]) * cs - (p[1] - c2[1]) * sn, c2[1] + (p[0] - c2[0]) * sn + (p[1] - c2[1]) * cs])) }, 'rot-' + b.id); };
    const curB = () => this.store.doc.buildings.find(q => q.id === b.id) ?? b;
    const dup = () => { const id = uid('b_'); this.run(() => { this.store.dispatch({ type: 'addBuilding', id, footprint: r.map(p => fr.toGeo([p[0] + 8, p[1] - 8])), floors: b.floors, nonRes: b.nonRes, use: b.use }); const { id: _i, footprint: _f, gen: _g, ...rest } = b; void _i; void _f; void _g; this.store.dispatch({ type: 'updateBuilding', id, patch: rest }); }); this.sel = id; this.scene.select(id); this.renderAll(); };
    const ib = (label: string, d: string, fn: () => void, id = '', cls = '') => h('button', { class: `rb ${cls}`, 'aria-label': tr(label), title: tr(label), ...(id ? { id } : {}), onclick: fn }, svgIcon(`<path d="${d}"/>`));
    const bkq = this.bkli(b), yopiq = this.dragMode === 'yoq' || this.qulfli(b), lockV = `${b.floors}|${yopiq ? 1 : 0}|${bkq ? 1 : 0}`;   // Binokordan qaytgan binoda qulf binoning oʻzida saqlanadi
    const qulfNomi = tr(bkq ? (yopiq ? 'Qulfni ochish: oʻlchami va qavatlarini oʻzgartirish' : 'Qulflash: oʻlchami va qavatlari oʻzgarmaydi') : yopiq ? 'Sichqoncha bilan tahrirni ochish' : 'Sichqoncha bilan tahrirni qulflash');
    const qulfla = () => { const x = this.store.doc.buildings.find(q => q.id === b.id); if (bkq && x?.bk) { const { och: _o, ...k } = x.bk; void _o; this.dragMode = 'auto'; upd({ bk: yopiq ? { ...k, och: 1 } : k }); toast(tr(yopiq ? 'Qulf ochildi. Oʻlchami oʻzgarsa, Binokorda yasalgan koʻrinishi yashirinadi.' : 'Bino qulflandi.')); } else this.dragMode = yopiq ? 'auto' : 'yoq'; this.renderInspector(); this.syncHandles(); };
    if (!el || el.dataset.bid !== b.id || el.dataset.v !== lockV) {
      el?.remove();
      el = h('div', { class: 'btools glassbar', role: 'toolbar', 'aria-label': tr('Bino amallari'), 'data-bid': b.id, 'data-v': lockV },
        h('button', { class: 'rb', id: 'iLock', 'aria-pressed': yopiq, 'aria-label': qulfNomi, title: qulfNomi, onclick: qulfla }, svgIcon(yopiq ? '<path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3"/>' : '<path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 7.5-2"/>')),
        h('span', { class: 'sepv' }),
        ib('Gʻarbga 1 m', 'M19 12H5M11 6l-6 6 6 6', () => moveBy(-1, 0)), ib('Shimolga 1 m', 'M12 19V5M6 11l6-6 6 6', () => moveBy(0, 1)),
        ib('Janubga 1 m', 'M12 5v14M6 13l6 6 6-6', () => moveBy(0, -1)), ib('Sharqqa 1 m', 'M5 12h14M13 6l6 6-6 6', () => moveBy(1, 0)),
        h('span', { class: 'sepv' }),
        ib('5° chapga burish', 'M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4', () => rot(5), 'rotL'), h('span', { class: 't-small num' }, '5°'), ib('5° oʻngga burish', 'M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4', () => rot(-5), 'rotR'),
        h('span', { class: 'sepv' }),
        ib('Qavat olib tashlash', 'M5 12h14', () => upd({ floors: Math.max(1, curB().floors - 1) }, 'fl-' + b.id)), h('span', { class: 'chip num' }, `${(b.z0 ?? 0) + b.floors} q`), ib('Qavat qoʻshish', 'M12 5v14M5 12h14', () => upd({ floors: Math.min(60, curB().floors + 1) }, 'fl-' + b.id)),
        h('span', { class: 'sepv' }),
        ib('Buyruq berish', 'M5 7l5 5-5 5M12 18h7', () => { const x = this.store.doc.buildings.find(q => q.id === b.id); if (!x) return; const r0 = x.footprint.map(frame(this.store.doc.origin).toLocal), k = centroid(r0); this.qutiOch({ tur: 'bino', ids: [x.id], nuqta: k, z: Math.min(...r0.map(p => this.scene.H(p[0], p[1]))) + bLevels(this.store.doc.settings, x).top }); }, 'iBuyruq'),
        ib('Nusxa (yoniga)', 'M8 8h11v11H8zM5 15V5h10', dup, 'iDup'), ib('Oʻchirish', 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', () => this.store.dispatch({ type: 'removeBuilding', id: b.id }), 'iDel', 'danger')) as HTMLDivElement;
      host.append(el);
    }
    this.joyBTools();
  }
  /** Bino asboblarining joyi doimiy: pastki qatorlar (asboblar, koʻrsatkichlar) ustida, sahnaning ochiq qismi oʻrtasida. Bino va kameraga bogʻlanmaydi:
      avval bino ortidan yurardi — tugma bosilganda yoki sahna surilganda sichqoncha ostidan siljib ketardi (egasi, 23.12) */
  private joyBTools(): void {
    const host = this.el.scene, el = host.querySelector<HTMLDivElement>('.btools'); if (!el) return;
    const hr = host.getBoundingClientRect(), pr = this.el.panel.getBoundingClientRect();
    const bars = ['.tb', '.kpibar'].map(q => document.querySelector<HTMLElement>(q)).filter((x): x is HTMLElement => !!x && x.getClientRects().length > 0);
    const ty = Math.max(64, Math.min(hr.height - 60, ...bars.map(x => x.getBoundingClientRect().top - hr.top - 56)));
    // chap panel ochiq boʻlsa — sahnaning undan oʻngdagi qismi (1024 px da ham panel ostida qolmaydi)
    const x0 = pr.width && pr.right > hr.left && pr.left <= hr.left + hr.width / 2 ? pr.right - hr.left : 0, half = el.offsetWidth / 2 + 8;
    Object.assign(el.style, { left: `${Math.max(x0 + half, (x0 + hr.width) / 2)}px`, top: `${ty}px` });
  }

  /** parsellar qadamida buziladiganlar foydalanuvchi tanloviga koʻra, keyingi qadamlarda — yashirin */
  private goneHidden = false;
  /** 3-qadam: birinchi bosilgan mavjud bino (ikkinchi bosish — saqlash ↔ buzish) */
  private keepArm: number | null = null;
  private syncGone(): void { const ip = STEPS.findIndex(x => x.id === 'parsel'), i = STEPS.indexOf(this.step); this.scene.setHideGone(i > ip || this.goneHidden); }
  private renderAll(): void {
    this.syncFade(); this.syncGone();
    this.renderRail(); this.renderPanel(); this.renderUlCard();
    const u = this.root.querySelector('#undo') as HTMLButtonElement | null; if (u) u.title = u.ariaLabel = this.store.canUndo ? tf('Bekor qilish: ${this.store.undoLabel} (Ctrl+Z)', { 'this.store.undoLabel': this.store.undoLabel }) : tr('Bekor qilish (Ctrl+Z)');
  }

  /* ---------- kontekst ---------- */
  /** Hujjatdagi holatga mos kontekstni koʻrsatish: kerak boʻlsa keshdan yoki tarmoqdan yuklash */
  private async ensureContext(force = false): Promise<void> {
    const doc = this.store.doc, cs = doc.context;
    // cheksiz xaritada uchastka loyiha markazidan uzoqda chizilgan boʻlsa — markaz uchastkaga koʻchadi (atrof shu yerda yuklanadi)
    if (doc.site?.rings[0]?.length) {
      const r = doc.site.rings[0], c: LngLat = [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];
      if (dist(doc.origin, c) > (cs.loaded ? Math.min(300, cs.radius * 0.3) : 150)) { this.run(() => this.store.dispatch({ type: 'setOrigin', origin: c })); return; }   // kamera onChange da joyida qoladi
    }
    if (!cs.loaded) { this.showContext(null); void this.showBaseMap(); return; }
    // toposyomka: joriy atrof — xom atrof + s'yomka (boshqa loyihaning s'yomkasi qolib ketmasin)
    if (this.ctxRaw && this.ctxMgr.current && (this.ctxMgr.current === this.ctxRaw || this.ctxMgr.current === this.topoMemo?.v || this.ctxMgr.current === this.padMemo?.v)) this.ctxMgr.current = this.withTopo(this.ctxRaw);
    const cur = this.ctxMgr.current, C = cs.area ? areaFrame(cs.area).center : doc.origin;   // chegara boʻyicha — atrof markazi chegara qutisi markazida
    const covers = (b: ContextBundle | null) => !!b && b.radius >= cs.radius && dist(b.center, C) + cs.radius <= b.radius + 60;
    if (!force && covers(cur)) { this.showContext(cur); return; }
    track('mr/calc/area', true);   // sahifada bir marta — har yuklashda emas (oldin ~20 hodisa / brauzer)
    if (this.ctx.busy && !force) return;
    this.ctx = { busy: true, msg: 'Keshdan…', frac: 0.02, err: '' }; this.renderPanel(); this.renderBadge();
    try {
      const b0 = await this.ctxMgr.load(C, cs.radius, (msg, frac) => { this.ctx.msg = msg; this.ctx.frac = frac; this.renderCtxProgress(); }, force);
      this.ctxRaw = b0; await this.loadTopoData();
      const b = this.ctxMgr.current = this.withTopo(b0);
      this.ctx = { busy: false, msg: '', frac: 1, err: '' };
      if (this.store.doc.origin === doc.origin) this.showContext(b);
      this.gpFollow();
      this.autoGrade();
    } catch (e) {
      const m = (e as Error).message;
      if (m === 'eskirdi') return;
      this.ctx = { busy: false, msg: '', frac: 0, err: m };
    }
    this.renderPanel(); this.renderBadge();
  }

  /** Atrof yangi joyda yuklangach: bosh reja qatlami bor-u, bu joyni qoplamasa — oʻzi qayta yuklanadi (bir joy uchun bir marta) */
  private gpKey = '';
  private gpFollow(): void {
    const doc = this.store.doc, gm = (doc.userLayers ?? []).find(isGenplanLayer);
    if (!gm || this.normSet() !== 'UZ' || this.ul.gp.busy) return;
    const bb = bboxAround(doc.origin, doc.context.radius), key = `${doc.id}|${doc.origin.join(',')}|${doc.context.radius}`;
    if (gpCovers(gm, bb) || key === this.gpKey) return;
    this.gpKey = key;
    void this.ul.loadGenplan(bb, gm.name).then(() => this.renderPanel());
  }

  /** Fon xaritasi — atrof yuklanguncha (joy tanlash uchun): cheksiz stilistik xarita kamera ortidan yuradi */
  private baseKey = '';
  private live: LiveBase | null = null;
  private liveAt: { c: XY; r: number; key: string } | null = null;
  private liveT = 0;
  private baseFail = false;
  private async showBaseMap(): Promise<void> {
    const doc = this.store.doc, key = `${doc.origin.join(',')}|${this.effBase}|${this.palKey}|${basePrefs().labels}`;
    if (key === this.baseKey) return; this.baseKey = key; this.liveAt = null;
    if (!navigator.webdriver && !this.baseFail) { this.followBase(true); return; }
    try {   // zaxira: Esri plitkalari, bir martalik rasm
      const sat = this.effBase === 'sputnik';
      const img = await loadBaseMap(doc.origin, 1500, sat ? 'sputnik' : 'maket');
      if (this.baseKey !== key || this.store.doc.context.loaded) return;
      await this.scene.setBaseMap(img, doc.origin);
      this.baseAttr(sat, `${tr('Fon')}: ${img?.attr ?? 'Esri'}`); this.baseDrawn();
      if (img && !this.framedCtx && !doc.site && !doc.buildings.length) { this.framedCtx = true; this.scene.frameRadius(600); }
    } catch { this.baseKey = ''; }
  }
  private baseAttr(sat: boolean, src: string): void {
    this.el.attr.hidden = false; (this.el.attr.querySelector('.sat') as HTMLElement).hidden = !sat;
    const cb = this.el.attr.querySelector('.carto') as HTMLElement; cb.hidden = sat; cb.textContent = ` · ${src}`;
  }
  /** kamera surilsa/yaqinlashsa — fon xaritasini qayta chizish (kechiktirib) */
  private followBase(now = false): void {
    const doc = this.store.doc;
    if (doc.context.loaded) { this.followCtx(now); return; }
    if (!this.baseKey || navigator.webdriver || this.baseFail) return;
    // 40 km gacha — 1:100 000 masshtabda ham xarita butun ekranni qoplaydi
    const v = this.scene.viewExtent(), r = Math.min(40000, Math.max(300, v.r)), key = this.baseKey, L = this.liveAt;
    if (L && L.key === key && Math.hypot(v.c[0] - L.c[0], v.c[1] - L.c[1]) < L.r * 0.3 && r < L.r * 1.25 && r > L.r * 0.5) return;
    clearTimeout(this.liveT);
    // koʻrinish chizish paytida olinadi: koʻchirish → kamerani moslash ketma-ketligida eski koʻrinish chizilmasin
    this.liveT = window.setTimeout(() => { const w = this.scene.viewExtent(); void this.drawLive(w.c, Math.min(40000, Math.max(300, w.r)), key); }, now ? 0 : 250);
  }
  /**
   * Atrof yuklangan: kamera yaqinlashganda — koʻrinayotgan joy uchun tiniq sunʼiy yoʻldosh qatlami (z ≤ 19, bir martalik
   * z 17 tasvir ustida); uzoqlashganda — atrof kvadratidan tashqarida fon xaritasi (qora boʻsh joy oʻrniga). Ikkisi ham
   * jonli xarita (MapLibre) orqali chiziladi, kamera toʻxtagach 250 ms kechikib.
   */
  private ctxLive: { kind: 'detail' | 'around'; c: XY; r: number; key: string } | null = null;
  private followCtx(now = false): void {
    const doc = this.store.doc, b = this.ctxMgr.current;
    if (navigator.webdriver || !b) return;   // baseFail (vektor fon zaxirasi) bunga taalluqli emas
    const v = this.scene.viewExtent(), R = doc.context.radius, sat = this.effBase === 'sputnik', pr = basePrefs();
    const key = `${doc.origin.join(',')}|${this.effBase}|${this.palKey}|${pr.labels}`;
    const kind: 'detail' | 'around' | null = sat && b.imagery && v.r < Math.min(700, R * 0.8) ? 'detail' : v.r > R * 0.9 ? 'around' : null;
    const L = this.ctxLive;
    if (!kind) { if (L?.kind === 'detail') { this.ctxLive = null; this.scene.setSatLayer(null, doc.origin); } clearTimeout(this.liveT); return; }
    if (L && L.kind === kind && L.key === key && Math.hypot(v.c[0] - L.c[0], v.c[1] - L.c[1]) < L.r * 0.3 && v.r < L.r * 1.25 && v.r > L.r * 0.5) return;
    clearTimeout(this.liveT);
    this.liveT = window.setTimeout(() => { const w = this.scene.viewExtent(); void this.drawCtxLive(kind, w.c, Math.max(60, w.r), key); }, now ? 0 : 250);
  }
  private async drawCtxLive(kind: 'detail' | 'around', c: XY, r: number, key: string): Promise<void> {
    // kvadrat koʻrinishdan 1,5 barobar katta: keyingi qayta chizishgacha (1,25·r yoki 0,3·r surish) keng ekranning cheti qora qolmasin
    const doc = this.store.doc, sat = this.effBase === 'sputnik', pr = basePrefs(), pk = this.palKey, R = Math.min(40000, r * 1.5);
    this.live ??= new LiveBase(...liveSize(this.el.scene));
    this.ctxLive = { kind, c, r, key };
    const img = await this.live.render(frame(doc.origin).toGeo(c), R, sat ? 'sat' : 'stil', pk, pr.labels).catch(() => null);
    if (!img || this.ctxLive?.key !== key || this.ctxLive.kind !== kind || !this.store.doc.context.loaded || this.store.doc.origin !== doc.origin) return;
    if (kind === 'detail') { this.scene.setSatLayer(img, doc.origin); return; }
    this.scene.setSatLayer(null, doc.origin);
    await this.scene.setBaseMap({ ...img, bg: sat ? '#2b2d2f' : palOf(pk).bg }, doc.origin);
  }
  private async drawLive(c: XY, r: number, key: string): Promise<void> {
    const doc = this.store.doc, sat = this.effBase === 'sputnik', pr = basePrefs(), pk = this.palKey;
    this.live ??= new LiveBase(...liveSize(this.el.scene));
    this.liveAt = { c, r: r * 1.15, key };
    const img = await this.live.render(frame(doc.origin).toGeo(c), r * 1.15, sat ? 'sat' : 'stil', pk, pr.labels).catch(() => null);
    if (this.baseKey !== key || this.store.doc.context.loaded) return;
    if (!img) { this.baseFail = true; this.baseKey = ''; this.liveAt = null; void this.showBaseMap(); return; }
    const first = !this.scene.hasBaseMap;
    if (this.store.doc.origin !== doc.origin) return;
    await this.scene.setBaseMap({ ...img, bg: sat ? '#2b2d2f' : palOf(pk).bg }, doc.origin);
    this.baseAttr(sat, 'Fon: © OpenMapTiles · OpenFreeMap'); this.baseDrawn();
    if (first && !this.framedCtx && !doc.site && !doc.buildings.length) { this.framedCtx = true; this.scene.frameRadius(600); }
  }
  /** Chegara boʻyicha yuklangan atrof — poligonga qirqilgan nusxa (eslab qolinadi) */
  private clipMemo: { b: ContextBundle; a: LngLat[]; v: ContextBundle } | null = null;
  private ctxView(b0: ContextBundle | null): ContextBundle | null {
    const a = this.store.doc.context.area, E = this.store.doc.roadEdits;
    const b = b0 && E?.length ? this.ctxEdited(b0) : b0;
    if (!b || !a) return b;
    if (this.clipMemo?.b === b && this.clipMemo.a === a) return this.clipMemo.v;
    const v = { ...b, osm: clipOsmToArea(b.osm, a) };
    this.clipMemo = { b, a, v }; return v;
  }
  /** Mavjud yoʻllar nuqta boʻyicha tahrir bilan (31.10): Project.roadEdits qoʻllangan nusxa (eslab qolinadi) */
  private editMemo: { b: ContextBundle; e: unknown; v: ContextBundle } | null = null;
  private ctxEdited(b: ContextBundle): ContextBundle {
    const e = this.store.doc.roadEdits;
    if (this.editMemo?.b === b && this.editMemo.e === e) return this.editMemo.v;
    const v = { ...b, osm: { ...b.osm, roads: applyRoadEdits(b.osm.roads, e) } };
    this.editMemo = { b, e, v }; return v;
  }
  private ctxRoads(): (ContextBundle['osm']['roads'][number] & { part?: number })[] { const b = this.ctxMgr.current; return b ? this.ctxEdited(b).osm.roads : []; }
  private showContext(b0: ContextBundle | null): void {
    const doc = this.store.doc, b = this.ctxView(b0);
    // 18.11 (egasi: «genplanlarda atrof yoʻq»): Chizmadon ochiq boʻlsa — atrof kelgach rejalar qayta chiziladi
    if (b0 && b0 !== this.chCtxB) { this.chCtxB = b0; setTimeout(() => this.chCtxCb?.(), 0); }
    if (b) { this.baseKey = ''; this.liveAt = null; this.ctxLive = null; void this.scene.setBaseMap(null, doc.origin); (this.el.attr.querySelector('.carto') as HTMLElement).hidden = true; }
    void this.scene.setContext(b, doc).then(() => {
      if (b) this.followCtx(true);
      this.ul.sync(this.store.doc);
      if (b) { this.syncKeep(); this.syncNbrs(); }
      if (b) this.akso.atrof();   // Chizmadon ochiq boʻlsa — «loyiha va atrof» sahifasi endi chiqadi
      if (b && !this.framedCtx) { this.framedCtx = true; if (doc.context.area) this.scene.frameDoc(this.store.doc, doc.context.area); else if (!doc.site) this.scene.frameRadius(Math.min(doc.context.radius, 350)); }
      // gorizont: kattaroq radiusdagi binolar (fon rejimida, xatoda jim)
      const fk = b && doc.context.layers.buildings && !doc.context.area ? `${b.center.join(',')}|${b.radius}|${doc.origin.join(',')}` : '';
      if (fk === this.farKey) return;
      this.farKey = fk; this.scene.setFar(null, doc);
      if (b && fk) void this.ctxMgr.loadFar(b.center, b.radius).then(f => { if (this.farKey === fk && f) this.scene.setFar(f.buildings, this.store.doc); });
    });
    this.el.attr.hidden = !b;
    const ovt = this.el.attr.querySelector('.ovt') as HTMLElement | null; if (ovt) ovt.hidden = !(b?.ovm && (b.ovm.added || b.ovm.heights));
    (this.el.attr.querySelector('.sat') as HTMLElement).hidden = this.effBase !== 'sputnik';
  }
  private framedCtx = false;
  /** uchastka ichidagi atrof binolari markazi (geo) — saqlanganlarni qayta topish uchun */
  private keepCands(): KeepCand[] { const fr = frame(this.store.doc.origin); return this.scene.inSite.map(x => ({ id: x.id, c: fr.toGeo(centroid(x.rings[0])) })); }
  private keepAt(): Record<string, LngLat> { const o: Record<string, LngLat> = {}; for (const c of this.keepCands()) o[c.id] = c.c; return o; }
  /** 02.11: atrof binolari markazi (geo) — olib tashlanganlarni boshqa manbadan yuklangach qayta topish uchun */
  private ctxCentres(ids?: number[]): Record<string, LngLat> {
    const o: Record<string, LngLat> = {}, want = ids ? new Set(ids) : null;
    for (const x of this.ctxMgr.current?.osm.buildings ?? []) if ((!want || want.has(x.id)) && x.rings[0]?.length) { const r = x.rings[0], n = r.length - (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? 1 : 0); let a = 0, b = 0; for (let i = 0; i < n; i++) { a += r[i][0]; b += r[i][1]; } o[x.id] = [a / n, b / n]; }
    return o;
  }
  private keepRings(): Record<string, LngLat[]> { const fr = frame(this.store.doc.origin), o: Record<string, LngLat[]> = {}; for (const x of this.scene.inSite) o[x.id] = x.rings[0].map(p => fr.toGeo(p)); return o; }
  /** atrof qayta yuklangach saqlangan binolarni id yoki markaz boʻyicha qayta bogʻlash (tarixga yozilmaydi) */
  private nbrSig: unknown[] = [];
  /** 22.12: uchastka atrofidagi mavjud binolar hujjatga (Project.nbrs) — bino uchi oynali yoki oynasizligi shulardan ham (core/nbrs, core/ends). Tarixga yozilmaydi; atrof yuklanmagan boʻlsa saqlangani qoladi */
  private syncNbrs(): void {
    const d = this.store.doc, ctx = this.ctxMgr.current; if (!ctx?.osm.buildings.length) return;
    const sig = [ctx, d.origin, d.site, d.keep, d.removed, d.ctxUse, d.nbrs]; if (sig.every((x, i) => x === this.nbrSig[i])) return;
    const n = nbrsOf(ctx.osm.buildings, d); if (!sameNbrs(d.nbrs, n)) this.store.amend({ type: 'setNbrs', nbrs: n });
    this.nbrSig = [ctx, d.origin, d.site, d.keep, d.removed, d.ctxUse, this.store.doc.nbrs];
  }
  private syncKeep(): void {
    this.syncRemoved();
    const d = this.store.doc; if (!d.keep.length || !this.scene.inSite.length) return;
    const r = reconcileKeep(d.keep, d.keepAt, this.keepCands(), d.origin), rings = this.keepRings();
    const noRing = r.keep.some(k => rings[k] && !d.keepRings?.[k]);   // eski loyiha: konturlar hali yozilmagan
    if (!r.changed && !noRing) return;
    this.store.amend({ type: 'setKeep', keep: r.keep, at: r.keepAt, rings });
  }
  /**
   * 02.11 (egasi: «binoni oʻchirsam, boʻlimdan boʻlimga oʻtganda yana qaytib chiqyapti»): olib tashlangan atrof binolari
   * faqat id bilan saqlanardi — atrof boshqa manbadan (Overpass ↔ OpenFreeMap ↔ Overture) yuklansa id oʻzgarib, bino qaytardi.
   * Endi markaz ham saqlanadi va keep kabi markaz boʻyicha qayta bogʻlanadi (tarixga yozilmaydi).
   */
  private syncRemoved(): void {
    const d = this.store.doc, rm = d.removed ?? []; if (!rm.length) return;
    const cc = this.ctxCentres(), cands: KeepCand[] = Object.entries(cc).map(([id, c]) => ({ id: Number(id), c }));
    if (!cands.length) return;
    // eski loyiha: markazlar yoʻq — hozirgi id lar topilsa markazini yozib qoʻyamiz
    const at0 = { ...d.removedAt }; let fill = false; for (const k of rm) if (!at0[k] && cc[k]) { at0[k] = cc[k]; fill = true; }
    const r = reconcileKeep(rm, at0, cands, d.origin);
    if (!r.changed && !fill) return;
    this.store.amend({ type: 'setRemoved', removed: r.keep, at: r.keepAt });
  }
  private farKey = '';
  /** Koʻchalar qadamida bosilgan OSM koʻchasi (loyihaga olish uchun) */
  private osmPick: { id: number; cls: string; w: number; name?: string; pts: LngLat[]; part?: number; /** bosilgan joy (mahalliy, m) — karta shu yerda ochiladi */ at?: XY } | null = null;
  /** tanlangan koʻcha / mavjud yoʻl nuqtasi (31.10): oʻchirish, qisqartirish, boʻlish */
  private selVtx: number | null = null;

  private renderBadge(): void {
    const b = this.el.badge, c = this.ctx;
    b.hidden = !c.busy && !c.err;
    b.dataset.s = c.err ? 'err' : 'busy';
    b.replaceChildren(c.err ? 'Atrof yuklanmadi — «Hudud» qadamida qayta urining' : kutYoz(c.msg || 'Atrof yuklanmoqda…'));
  }

  private renderCtxProgress(): void {
    this.renderBadge();
    const bar = this.el.panel.querySelector<HTMLElement>('.prog i'), t = this.el.panel.querySelector<HTMLElement>('#ctxMsg');
    if (bar) bar.style.width = `${Math.round(this.ctx.frac * 100)}%`; if (t) t.textContent = this.ctx.msg;
  }

  private async doSearch(q: string): Promise<void> {
    if (!q.trim()) return;
    this.search = { ...this.search, q, busy: true, err: '', res: [] }; this.renderPanel();
    try { this.search.res = await geocode(q, this.store.doc.origin); if (!this.search.res.length) this.search.err = 'Hech narsa topilmadi. Shahar, koʻcha, mahalla yoki «41.311, 69.279» koʻrinishida yozing.'; }
    catch (e) { this.search.err = (e as Error).message || 'Qidiruvda xato'; }
    this.search.busy = false; this.renderPanel();
  }

  /* ===== Dunyo xaritasi: 3D sahna ~16 km dan uzoqqa chiqmaydi — undan nariga MapLibre (butun dunyo) ===== */
  private world = new WorldMap({
    onArrive: (c, halfM) => this.arriveWorld(c, halfM),
    onClose: () => this.closeWorld(),
    inset: () => { const p = this.el.panel, st = this.el.stage; if (!p?.offsetWidth || !st) return 0; return Math.max(0, p.getBoundingClientRect().right - st.getBoundingClientRect().left + 12); },
  });
  private async openWorld(bbox?: [number, number, number, number], mark?: LngLat): Promise<void> {
    this.quti?.yop();
    this.closePop();
    const o = this.store.doc.origin, v = this.scene.viewExtent(), here = frame(o).toGeo(v.c);
    // 3D dagi aynan shu markaz va masshtab bilan ochiladi — uzoqlashtirish uzilmasdan davom etadi
    await this.world.show(here, zoomFor(this.scene.viewHalfWidth(), here[1], this.el.scene.clientWidth || 1000), bbox, mark ?? o, this.effBase === 'sputnik' ? 'sat' : 'stil');
    this.el.stage.classList.add('wm-on');
  }
  private closeWorld(): void { this.world.hide(); this.el.stage.classList.remove('wm-on'); }
  private arriving = false;
  /** Dunyo xaritasidan 3D ga: sahna xaritadagi markaz va masshtabda ochiladi; fon chizilguncha dunyo xaritasi ustida turadi, keyin soʻnadi */
  private async arriveWorld(c: LngLat, halfW: number): Promise<void> {
    if (this.arriving) return;
    const doc = this.store.doc, p = frame(doc.origin).toLocal(c), far = Math.hypot(p[0], p[1]) > 12000;
    if (far && (doc.site || doc.buildings.length)) {   // chizilgan narsalar bor — avvalgidek soʻraladi
      this.closeWorld();
      this.goTo({ name: tr('Xaritada tanlangan joy'), detail: '', at: c }, null);
      if (this.search.pending && this.step.id !== 'uchastka') { const s = STEPS.find(x => x.id === 'uchastka'); if (s) this.go(s); }
      this.renderPanel(); return;
    }
    this.arriving = true;
    try {
      const done = this.baseSettled();
      if (far) { void this.scene.setBaseMap(null, doc.origin); this.goTo({ name: tr('Xaritada tanlangan joy'), detail: '', at: c }, null, halfW); }
      else {
        this.scene.frameView(p[0], p[1], halfW);
        if (!doc.site && !doc.buildings.length) { this.joy = { id: doc.id, name: '', at: c, o: doc.origin }; this.renderPanel(); }   // 20.12: yaqin joy — markaz koʻchmaydi, lekin joy tanlandi
      }
      await done;
    } finally { this.arriving = false; }
    this.world.fadeOut(); this.el.stage.classList.remove('wm-on');
  }
  /** Fon xaritasi navbatdagi chizilishi tugaguncha (koʻpi bilan 2,5 s) kutish */
  private baseWaiters: (() => void)[] = [];
  private baseSettled(): Promise<void> {
    return new Promise(res => { const t = setTimeout(() => res(), navigator.webdriver || this.store.doc.context.loaded || this.baseFail ? 150 : 2500); this.baseWaiters.push(() => { clearTimeout(t); res(); }); });
  }
  private baseDrawn(): void { const w = this.baseWaiters; this.baseWaiters = []; w.forEach(f => f()); }
  /** Qidiruv natijasi: davlat / viloyat / katta shahar — dunyo xaritasida chegarasiga moslab; kichik joy — darhol 3D */
  private pickPlace(p: Place): void {
    if (p.bbox && bboxKm(p.bbox) > 12) { this.search.res = []; this.renderPanel(); void this.openWorld(p.bbox, p.at); return; }
    if (this.world.open) this.closeWorld();
    this.goTo(p, null);
  }

  private goTo(p: Place, carry: boolean | null, halfW?: number): void {
    const doc = this.store.doc;
    if (carry === null && (doc.site || doc.buildings.length)) { this.search.pending = p; this.renderPanel(); return; }
    this.search.pending = null; this.search.res = []; this.joy = { id: doc.id, name: p.name || '', at: p.at, o: p.at };
    this.framedCtx = false;
    // 14.11 audit (Loyihalar): nomi hali sukutda boʻlsa — «joy, sana» (masalan «Chilonzor, 14.11»)
    // 05.12 (sinov 13): joy nomi koordinata boʻlsa («41.29100, 69.44») — nom tumandan (Chizmadon chegaralari), koordinata nom boʻlmaydi
    const day = new Date().toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
    const coordName = !!p.name && /^\s*-?\d+(\.\d+)?\s*[,;\s]\s*-?\d/.test(p.name);
    const autoName = isDefaultName(doc.name) && p.name && !coordName ? `${p.name.split(',')[0].trim()}, ${day}` : null;
    if (isDefaultName(doc.name) && (coordName || !p.name)) void this.nameFromPlace(p.at, day);
    this.run(() => { this.store.dispatch({ type: 'moveProject', origin: p.at, carry: !!carry }); if (doc.context.area) this.store.dispatch({ type: 'setContext', patch: { area: null, radius: 500 } }); if (autoName) this.store.dispatch({ type: 'rename', name: autoName }); this.syncSeismic(); });
    if (halfW) { this.scene.frameView(0, 0, halfW); this.framedCtx = true; }   // dunyo xaritasidan — oʻsha masshtabda, fon chizilgach qayta moslanmaydi
    else this.scene.frameRadius(doc.site && carry ? 0 : 250);
    if (doc.site && carry) this.scene.frameDoc(this.store.doc);
    this.carea.follow(p.at);   // 20.12: kamera qimirlamasa (0,0 da edi) tegilmagan ramka eski joyda qolar edi; shakl va oʻlcham saqlanadi
  }

  /** Nomi hali sukutda — joyning tumani (yoki viloyati) bilan: «Yuqorichirchiq tumani, 05.12» */
  private async nameFromPlace(at: [number, number], day: string): Promise<void> {
    if (!(await loadGeo().catch(() => null))) return;
    const doc = this.store.doc; if (!isDefaultName(doc.name) || doc.origin[0] !== at[0] || doc.origin[1] !== at[1]) return;
    const R0 = resolve(at[1], at[0]); if (!R0.inside) return;
    // 07.12 (T1): Toshkent shahrida tuman chegaralari qoʻpol — nom «Toshkent shahri» (avval «Qibray tumani», «Yakkasaroy tumani» chiqardi)
    // 09.12 (Q1, Q6): shahar yoki viloyat — oʻz aniq chegarasi bilan (Sergeli loti «Yakkasaroy tumani» deb nomlanardi); Yangi Toshkent — oʻz nomi
    const city = inToshkentShahar(at[0], at[1]), tasR = !city && R0.reg?.n === 'Tashkent';
    const R = city || tasR ? { ...R0, reg: { ...(R0.reg ?? { n: '' }), n: city ? 'Tashkent' : 'Tashkent Region' } as NonNullable<typeof R0.reg>, dis: null } : noAutoDistrict(R0.reg?.n) ? { ...R0, dis: null } : R0;
    this.store.dispatch({ type: 'rename', name: `${inYangiToshkent(at[0], at[1]) ? 'Yangi Toshkent' : placeName(R)}, ${day}` });
  }

  /** Kvartalni bosib aniqlash: yoʻllar, temir yoʻl va suv — toʻsiq */
  private pickBlock(xy: XY): void {
    const b = this.ctxMgr.current, doc = this.store.doc; if (!b) return;
    const fr = frame(doc.origin);
    const NOT = /^(footway|path|cycleway|steps|track|bridleway|corridor|construction|proposed|platform|raceway)$/;
    const MINOR = /^(service|living_street|unclassified|pedestrian)$/;
    const ok = (r: { cls: string; sub?: string }) => !NOT.test(r.cls)
      && !(r.cls === 'service' && /driveway|parking_aisle|drive-through|emergency_access/.test(r.sub ?? ''))
      && !(this.blockMode === 'yirik' && MINOR.test(r.cls));
    const bars: Barrier[] = [
      ...this.ctxRoads().filter(r => ok(r) && !(doc.removedRoads ?? []).includes(r.id)).map(r => ({ pts: r.pts.map(fr.toLocal), w: r.w })),
      ...b.osm.rails.map(r => ({ pts: r.pts.map(fr.toLocal), w: r.w + 4 })),
      ...b.osm.waterways.filter(w => /river|canal/.test(w.cls)).map(w => ({ pts: w.pts.map(fr.toLocal), w: w.w })),
    ];
    const res = detectBlock(bars, b.osm.water.map(a => a.rings[0].map(fr.toLocal)), xy, { window: Math.min(1400, 2 * doc.context.radius + 200) });
    if (!res.ok) { toast(res.reason); return; }
    void this.putSite([res.ring.map(fr.toGeo)], () => { this.setTool(null); this.scene.frameDoc(this.store.doc); });
    toast(`Kvartal aniqlandi: ${fmt(res.area / 1e4, 2)} ga. Chegarani yoʻl chetidan oladi — kerak boʻlsa qaytadan chizing.`);
  }

  /* ---------- chegara fayli (uchastka va atrof hududi) ---------- */
  /** Fayl tanlash oynasi → chegara (GeoJSON, KML/KMZ, DXF; WGS84 yoki UTM avtomatik) */
  private pickBoundary(then: (b: Boundary, file: string) => void): void {
    const inp = h('input', { type: 'file', accept: BOUNDARY_ACCEPT, hidden: true, id: 'bndFile' }) as HTMLInputElement;
    inp.addEventListener('change', async () => {
      const f = inp.files?.[0]; inp.remove(); if (!f) return;
      try { then(parseBoundary(f.name, new Uint8Array(await f.arrayBuffer()), this.store.doc.origin), f.name); }
      catch (e) { toast(tr((e as Error).message || 'Faylni oʻqib boʻlmadi')); }
    });
    this.root.append(inp); inp.click();
  }
  /** Atrofni chegara ichida yuklash: markaz — chegara qutisi markazi, radius — qutining yarmi + zaxira */
  private applyArea(ring: LngLat[]): void {
    const F = areaFrame(ring), doc = this.store.doc;
    if (F.radius > CTX_R_MAX) { toast(tf('Hudud juda katta: ${a} km. Brauzerda ${m} km gacha yuklanadi — chegarani kichikroq qismlarga boʻling.', { a: fmt(2 * F.radius / 1000, 1), m: fmt(2 * CTX_R_MAX / 1000, 0) })); return; }
    this.framedCtx = false;
    this.run(() => {
      if (!doc.site && !doc.buildings.length) { this.store.dispatch({ type: 'moveProject', origin: F.center, carry: false }); this.syncSeismic(); }
      this.store.dispatch({ type: 'setContext', patch: { area: ring.map(p => [p[0], p[1]] as LngLat), radius: Math.max(CTX_R_MIN, F.radius), loaded: true } });
    });
  }
  /** «Hudud»: chegara ichini yuklash — fayldan, uchastkadan yoki oʻz qatlamidan */
  private areaBlock(): HTMLElement {
    const doc = this.store.doc, cs = doc.context, box = h('div', { class: 'col', id: 'areaBox' });
    box.append(h('div', { class: 'glabel' }, h('span', {}, tr('yoki chegara ichini yuklash'))));
    if (cs.area) {
      const ha = ringAreaM2(cs.area) / 1e4, side = 2 * cs.radius / 1000;
      box.append(h('div', { class: 'group' }, h('div', { class: 'li', id: 'areaSt' }, h('span', { class: 'k' }, h('b', {}, tf('Chegara: ${a} ga', { a: fmt(ha, ha < 100 ? 1 : 0) })), h('span', { class: 'sub' }, tf('Atrof ${s} × ${s} km kvadratda yuklanadi va chegaraga qirqiladi.', { s: fmt(side, 1) }))),
        h('button', { class: 'btn btn-sm btn-ghost', id: 'areaOff', onclick: () => this.run(() => this.store.dispatch({ type: 'setContext', patch: { area: null, radius: Math.min(1000, Math.max(300, Math.round(cs.radius / 250) * 250)) } })) }, tr('Olib tashlash')))));
    }
    const polys = (doc.userLayers ?? []).filter(m => m.kind === 'chegara' || m.kind === 'yer').map(m => ({ m, ring: this.largestRing(this.ul.data.get(m.id)) })).filter(x => x.ring);
    box.append(h('div', { class: 'row', style: 'flex-wrap:wrap' },
      h('button', { class: 'btn btn-sm', id: 'areaFile', onclick: () => this.pickBoundary((b, f) => { toast(tf('«${f}»: ${a} ga, ${c}', { f, a: fmt(b.areaHa, 1), c: crsLabel(b.crs) })); this.applyArea(b.rings[0]); }) }, ...icl(IC.plus, tr('Chegara fayli'))),
      doc.site ? h('button', { class: 'btn btn-sm', id: 'areaSite', onclick: () => this.applyArea(doc.site!.rings[0]) }, tr('Uchastka chegarasi')) : '',
      ...polys.map(({ m, ring }) => h('button', { class: 'btn btn-sm', 'data-areaul': m.id, title: tr('Qatlamdagi eng katta poligon'), onclick: () => this.applyArea(ring!) }, tf('«${n}» qatlamidan', { n: m.name })))));
    box.append(h('span', { class: 't-small' }, tr('GeoJSON, KML/KMZ yoki DXF (yopiq polilayn). Koordinatalar: WGS84 yoki UTM (zona faylda yozilgan yoki loyiha hududi boʻyicha) — avtomatik aniqlanadi. 12 × 12 km gacha.')));
    return box;
  }
  private largestRing(fs: ULFeature[] | undefined): LngLat[] | null {
    let best: LngLat[] | null = null, A = 0;
    for (const f of fs ?? []) for (const p of f.polys ?? []) { const a = ringAreaM2(p[0]); if (a > A) { A = a; best = p[0]; } }
    return best;
  }

  /* ---------- toposyomka (08.12, 1-bosqich; core/topo.ts) ---------- */
  /** Tarmoqdan / keshdan kelgan atrof (s'yomkasiz) — s'yomka almashsa shundan qayta birlashtiriladi */
  private ctxRaw: ContextBundle | null = null;
  /** S'yomka nuqtalari (WGS84 [lng, lat, z]) — IndexedDB dan */
  private topoData: { id: string; xyz: number[]; plan?: PlanLine[] } | null = null;
  private topoMemo: { raw: ContextBundle; id: string; fk: string; v: ContextBundle } | null = null;
  private topoBusy = '';
  private dwgEnabled = false;
  /** Atrof + s'yomka: relyef toʻri s'yomka bilan almashtiriladi (eslab qolinadi) */
  private withTopo(raw: ContextBundle): ContextBundle { return this.withPads(this.withTopo0(raw)); }
  /** 09.12: relyef tahriri — maydonchalar s'yomka/plitka relyefi ustidan qo'llanadi (core/pads.ts) */
  private padMemo: { base: ContextBundle; pads: Pad[] | undefined; v: ContextBundle } | null = null;
  private withPads(base: ContextBundle): ContextBundle {
    const pads = this.store.doc.pads;
    if (!pads?.length || !base.terrain) return base;
    if (this.padMemo?.base === base && this.padMemo.pads === pads) return this.padMemo.v;
    const v = { ...base, terrain: applyPads(base.terrain, pads) };
    this.padMemo = { base, pads, v }; return v;
  }
  private withTopo0(raw: ContextBundle): ContextBundle {
    const t = this.store.doc.topo, d = t && this.topoData?.id === t.id ? this.topoData : null;
    if (!t || !d || !raw.terrain) return raw;
    const fk = t.fit ? `${t.fit.dx},${t.fit.dy},${t.fit.rot},${t.fit.scale ?? 1}` : '';   // 11.12: joyiga qoʻyish
    if (this.topoMemo?.raw === raw && this.topoMemo.id === t.id && this.topoMemo.fk === fk) return this.topoMemo.v;
    const v = { ...raw, terrain: mergeTopo(raw.terrain, fitXyz(d.xyz, t.bbox, t.fit), t.id) };
    this.topoMemo = { raw, id: t.id, fk, v }; return v;
  }
  private async loadTopoData(): Promise<void> {
    const doc = this.store.doc, t = doc.topo;
    if (!t) { this.topoData = null; return; }
    if (this.topoData?.id === t.id) return;
    const r = await getLayerData<{ xyz: number[]; plan?: PlanLine[] }>(doc.id, t.id).catch(() => null);
    if (this.tugadi || this.store.doc.id !== doc.id || this.store.doc.topo?.id !== t.id) return;
    this.topoData = r?.[0]?.xyz ? { id: t.id, xyz: r[0].xyz, ...(Array.isArray(r[0].plan) ? { plan: r[0].plan } : {}) } : null;
  }
  /** Hujjatdagi s'yomka oʻzgardi (import, olib tashlash, bekor qilish, boshqa loyiha) — relyef qayta birlashtiriladi */
  private async syncTopo(): Promise<void> {
    const id = this.store.doc.topo?.id;
    await this.loadTopoData();
    if (this.tugadi || this.store.doc.topo?.id !== id) return;
    // atrof boshqa yoʻl bilan oʻrnatilgan boʻlsa (s'yomkasiz) — shu xom atrof
    const cur = this.ctxMgr.current;
    if (!this.ctxRaw && cur && !cur.terrain?.topo && !cur.terrain?.pads) this.ctxRaw = cur;
    const raw = this.ctxRaw;
    if (!raw) { this.renderPanel(); return; }
    const v = this.withTopo(raw);
    if (v === this.ctxMgr.current) return;
    this.ctxMgr.current = v;
    this.hydroCache = null;
    this.grd.res = null;   // vertikal reja — yangi relyefda qayta
    this.showContext(v); this.autoGrade(); this.renderPanel();
  }
  private pickTopo(swap?: boolean, again?: { name: string; raw: TopoRaw }): void {
    if (this.topoBusy) return;
    const go = async (name: string, input: TopoRaw | File) => {
      const doc = this.store.doc, anchor: LngLat = doc.site?.rings[0]?.length ? [doc.site.rings[0].reduce((a, p) => a + p[0], 0) / doc.site.rings[0].length, doc.site.rings[0].reduce((a, p) => a + p[1], 0) / doc.site.rings[0].length] : doc.origin;
      const dwg = this.dwgEnabled && /\.dwg$/i.test(name);
      this.topoBusy = tr(dwg ? 'DWG oʻqilmoqda…' : 'Toposyomka oʻqilmoqda…'); this.renderPanel();
      try {
        const current = () => !this.tugadi && this.store.doc === doc;
        if (dwg && input instanceof File && !localDwg) {
          if (!currentUser() && !await checkAuth() && !await loginDialog(tr('Davom etish uchun kiring.'))) return;
          if (!current()) return;
        }
        const raw = !(input instanceof File) ? input : dwg
          ? await (await import('./dwg')).openDwg(input, current)
          : parseTopo(name, await input.text());
        if (!raw || !current()) return;
        const p = planTopo(raw, anchor, swap);
        const id = `topo_${uid().replace(/[^\w-]/g, '').slice(0, 30)}`;
        await putLayerData(doc.id, id, [{ xyz: p.xyz, ...(p.plan ? { plan: p.plan } : {}) }]);
        if (!current()) { void deleteLayerData(doc.id, id).catch(() => {}); return; }
        this.topoData = { id, xyz: p.xyz, ...(p.plan ? { plan: p.plan } : {}) }; this.topoFile = { id, name, raw };
        const meta: TopoMeta = { id, name: name.slice(0, 120), crs: p.crs, swapped: p.swapped, nPts: p.nPts, nLines: p.nLines, zmin: p.zmin, zmax: p.zmax, bbox: p.bbox, added: new Date().toISOString().slice(0, 10), ...(p.loc ? { loc: p.loc } : {}), ...(p.plan ? { nPlan: p.plan.length } : {}) };
        // 11.12: shahar xotirasi — shu mahalliy tizim avval joylangan boʻlsa, s'yomka oʻzi joyiga tushadi
        const cf = fitFromCity(meta, cityMem());
        if (cf) { const { src: _s, ...f } = cf; meta.fit = f; }
        this.topoWarn = p.warn;
        this.run(() => this.store.dispatch({ type: 'setTopo', topo: meta }));
        // Oldingi qatlam boshqa importlar kabi saqlanadi: undo uning id sini qaytaradi.
        track('mr/topo', true);
        toast(tf('Toposyomka: ${n} nuqta, ${g} gorizont · ${c}', { n: fmt(p.nPts), g: fmt(p.nLines), c: tr(topoCrsLabel(p.crs)) }));
        if (p.plan?.length) toast(tf('Chizmadan ${n} ta chiziq olindi (yoʻl, bino, ariq…) — «Joyiga qoʻyish» oynasida sputnik ustida koʻrinadi', { n: fmt(p.plan.length) }));
        if (meta.fit) toast(tr('Mahalliy tizim avval joylangan — s\'yomka oʻsha bogʻlanish boʻyicha oʻz joyiga qoʻyildi. Tekshirib koʻring.'));
      } catch (e) { toast(tr((e as Error).message || 'Faylni oʻqib boʻlmadi')); }
      finally { this.topoBusy = ''; if (!this.tugadi) this.renderPanel(); }
    };
    if (again) { void go(again.name, again.raw); return; }
    const inp = h('input', { type: 'file', accept: this.dwgEnabled ? TOPO_ACCEPT + ',.dwg' : TOPO_ACCEPT, hidden: true, id: 'topoFile' }) as HTMLInputElement;
    inp.addEventListener('cancel', () => inp.remove());
    inp.addEventListener('change', () => { const f = inp.files?.[0]; inp.remove(); if (f) void go(f.name, f); });
    this.root.append(inp); inp.click();
  }
  /** Ustunlarni almashtirganda birliklari aniqlangan asl nuqtalardan foydalaniladi. */
  private topoFile: { id: string; name: string; raw: TopoRaw } | null = null;
  private topoWarn: string[] = [];
  /** 1-qadam: «Relyef tahriri» — maydonchalar (09.12, egasi: Hektar namunasi) */
  private padsBlock(): HTMLElement {
    const doc = this.store.doc, pads = doc.pads ?? [], g = this.ctxMgr.current?.terrain, box = h('div', { class: 'col', id: 'padBox', style: 'gap:6px' });
    const drawing = this.tool instanceof PolygonTool && this.padDraw;
    box.append(h('div', { class: 'glabel' }, h('span', {}, tr('Relyef tahriri')), h('span', {}, tr('Maydonchalar (terrasa)'))));
    const put = (p: Pad) => this.run(() => this.store.dispatch({ type: 'putPad', pad: p }));
    pads.forEach((p, i) => {
      const st = g?.pads?.find(q => q.id === p.id);
      const z = h('input', { type: 'number', class: 'inp', step: '0.1', value: String(p.z), id: `padZ${i}`, 'aria-label': tr('Otmetka, m'), style: 'width:88px',
        onchange: (e: Event) => { const v = parseFloat((e.target as HTMLInputElement).value.replace(',', '.')); if (Number.isFinite(v)) put({ ...p, z: Math.round(v * 100) / 100 }); } }) as HTMLInputElement;
      const nudge = (d: number, lbl: string) => h('button', { class: 'btn btn-sm btn-ghost', type: 'button', 'aria-label': lbl, onclick: () => put({ ...p, z: Math.round((p.z + d) * 100) / 100 }) }, d > 0 ? '+0,5' : '−0,5');
      const sl = h('select', { class: 'inp', id: `padS${i}`, 'aria-label': tr('Qiyalik'), onchange: (e: Event) => put({ ...p, slope: parseFloat((e.target as HTMLSelectElement).value) }) },
        ...PAD_SLOPES.map(m => h('option', { value: String(m), selected: m === p.slope }, `1:${fmt(m, Number.isInteger(m) ? 0 : 1)}`)));
      box.append(h('div', { class: 'group', id: `pad${i}` },
        h('div', { class: 'li' }, h('span', { class: 'k' }, h('b', {}, tf('Maydoncha ${n}', { n: i + 1 })),
          st ? h('span', { class: 'sub', id: `padSt${i}` }, tf('${a} m² · yer ${l}–${u} m · qazish ${c} m³ · toʻkish ${f} m³', { a: fmt(st.area), l: fmt(st.hMin, 1), u: fmt(st.hMax, 1), c: fmt(st.cut), f: fmt(st.fill) })) : ''),
          h('button', { class: 'btn icon-btn btn-ghost', id: `padDel${i}`, 'aria-label': tr('Maydonchani oʻchirish'), title: tr('Maydonchani oʻchirish'), onclick: () => this.run(() => this.store.dispatch({ type: 'removePad', id: p.id })) }, svgIcon(IC.trash))),
        h('div', { class: 'row', style: 'gap:4px;align-items:center;flex-wrap:wrap' }, h('span', { class: 't-small' }, tr('Otmetka')), z, h('span', { class: 't-small' }, 'm'), nudge(-0.5, tr('Pastga 0,5 m')), nudge(0.5, tr('Yuqoriga 0,5 m')), h('span', { class: 't-small' }, tr('Qiyalik')), sl),
        h('button', { class: 'btn btn-sm btn-ghost', type: 'button', id: `padBal${i}`, title: tr('Otmetkani qazish = toʻkish boʻladigan qilib tanlash'), disabled: !this.padMemo?.base.terrain, onclick: () => {
          const b = this.padMemo?.base.terrain, z = b ? padBalanceZ(b, this.store.doc.pads ?? [], i) : null;
          if (z !== null && z !== p.z) put({ ...p, z }); } }, st ? tf('Balansga keltirish (${b} m³)', { b: `${st.fill - st.cut > 0 ? '+' : ''}${fmt(st.fill - st.cut)}` }) : tr('Balansga keltirish'))));
    });
    const tot = (g?.pads ?? []).reduce((a, q) => ({ c: a.c + q.cut, f: a.f + q.fill }), { c: 0, f: 0 });
    if (pads.length > 1 && g?.pads) box.append(h('span', { class: 't-small', id: 'padTot' }, tf('Jami: qazish ${c} m³ · toʻkish ${f} m³', { c: fmt(tot.c), f: fmt(tot.f) })));
    box.append(h('div', { class: 'row' }, h('button', { class: drawing ? 'btn btn-sm btn-primary' : 'btn btn-sm', id: 'padAdd', disabled: !g, onclick: () => {
      if (drawing) { this.padDraw = false; this.setTool(null); return; }
      this.padDraw = true;
      this.setTool(new PolygonTool(this.scene, r => {
        this.padDraw = false; this.setTool(null);
        const f = frame(this.store.doc.origin), ring = r.map(f.toGeo), t = this.ctxMgr.current?.terrain, gr = t ? padGround(t, ring) : null;
        put({ id: `pad_${uid().replace(/[^\w-]/g, '').slice(0, 30)}`, ring, z: gr ? Math.round(gr.mean * 10) / 10 : 0, slope: 2 });
      }, toast));
    } }, ...icl(drawing ? IC.x : IC.plus, drawing ? tr('Bekor qilish') : tr('Maydoncha chizish')))));
    box.append(h('span', { class: 't-small' }, g ? tr('Poligon chizing — ichida yer tekis otmetkaga keltiriladi, atrofida qiyalik oʻzi hosil boʻladi. Hajmlar — taxminiy, relyef aniqligiga bogʻliq.') : tr('Avval atrofni (relyef bilan) yuklang.')));
    return box;
  }
  private padDraw = false;
  /** Maydonchalar yer ishlari jami (relyefga qo'llangan bo'lsa), m³ */
  private padTotals(): { cut: number; fill: number } | null {
    const ps = this.store.doc.pads?.length ? this.ctxMgr.current?.terrain?.pads : undefined;
    return ps?.length ? ps.reduce((a, q) => ({ cut: a.cut + q.cut, fill: a.fill + q.fill }), { cut: 0, fill: 0 }) : null;
  }
  /** 1-qadam: «Toposyomka» bloki */
  private topoBlock(): HTMLElement {
    const doc = this.store.doc, t = doc.topo, g = this.ctxMgr.current?.terrain, box = h('div', { class: 'col', id: 'topoBox', style: 'gap:6px' });
    box.append(h('div', { class: 'glabel' }, h('span', {}, tr('Toposyomka')), h('span', {}, this.dwgEnabled ? 'DWG · DXF · CSV' : 'DXF · CSV')));
    if (t) {
      const st = g?.topo?.id === t.id ? g.topo : null;
      box.append(h('div', { class: 'group' }, h('div', { class: 'li', id: 'topoSt' }, h('span', { class: 'k' }, h('b', {}, t.name),
        h('span', { class: 'sub' }, tf('${n} nuqta · ${g} gorizont · ${a}–${b} m · ${c}', { n: fmt(t.nPts), g: fmt(t.nLines), a: fmt(t.zmin, 1), b: fmt(t.zmax, 1), c: tr(topoCrsLabel(t.crs)) })),
          st ? h('span', { class: 'sub' }, tf('Relyef s\'yomkadan: ${a} ga, toʻr ${s} m; plitka relyefidan farq ${d} m', { a: fmt(st.ha, 2), s: fmt(st.step, Number.isInteger(st.step) ? 0 : 1), d: fmt(st.dz, 1) })) : h('span', { class: 'sub' }, this.topoData?.id === t.id ? tr('Atrof yuklangach relyefga qoʻshiladi') : tr('Nuqtalar bu brauzerda topilmadi — faylni qayta yuklang'))),
        h('button', { class: 'btn btn-sm btn-ghost', id: 'topoOff', onclick: () => { this.run(() => this.store.dispatch({ type: 'setTopo', topo: null })); this.topoFile = null; this.topoWarn = []; } }, tr('Olib tashlash')))));
      // 11.12: joyiga qoʻyish — sudrash / 2 nuqta / shahar xotirasi (ui/topofit.ts)
      const f = t.fit;
      if (t.crs === 'mahalliy' && !f) box.append(h('div', { class: 'note warn', id: 'topoLocal' }, tr('Mahalliy koordinata tizimi: s\'yomka uchastka markaziga burilishsiz qoʻyildi — joylashuv taxminiy. «Joyiga qoʻyish» bilan sputnik ustida toʻgʻrilang.')));
      if (f) box.append(h('div', { class: 'note', id: 'topoFitSt' }, tf(f.how === 'shahar' ? 'Shahar xotirasidan joylandi: siljish ${d} m, burilish ${r}°' : f.how === 'nuqta' ? 'Tayanch nuqtalar bilan joylandi: siljish ${d} m, burilish ${r}°' : 'Qoʻlda joylandi: siljish ${d} m, burilish ${r}°', { d: fmt(Math.hypot(f.dx, f.dy), 1), r: fmt(f.rot, 2) }) + (f.scale ? ' · ' + fmt(f.scale * 100, 3) + ' %' : '') + (f.err != null && f.how === 'nuqta' ? ' · ' + tf('xato ±${e} m', { e: fmt(f.err, 2) }) : '')));
      box.append(h('div', { class: 'row', style: 'gap:6px' },
        h('button', { class: t.crs === 'mahalliy' && !f ? 'btn btn-sm btn-primary' : 'btn btn-sm', id: 'topoFit', disabled: this.topoData?.id !== t.id, onclick: () => this.openTopoFit() }, tr('Joyiga qoʻyish')),
        f ? h('button', { class: 'btn btn-sm btn-ghost', id: 'topoFitOff', onclick: () => this.run(() => this.store.dispatch({ type: 'setTopoFit', fit: null })) }, tr('Asl joyiga')) : null));
      for (const w of this.topoFile?.id === t.id ? this.topoWarn : []) if (!(t.crs === 'mahalliy' && w.startsWith('Koordinata tizimi aniqlanmadi'))) box.append(h('div', { class: 'note warn' }, tr(w)));   // 09.12: mahalliy tizim izohi bir marta
      if (this.topoFile?.id === t.id) box.append(h('div', { class: 'row' }, h('button', { class: 'btn btn-sm btn-ghost', id: 'topoSwap', title: tr('X va Y ustunlari oʻrnini almashtirib qayta oʻqish'), onclick: () => this.pickTopo(!t.swapped, this.topoFile!) }, tr('X ↔ Y almashtirish'))));
    }
    box.append(h('div', { class: 'row' }, h('button', { class: 'btn btn-sm', id: 'topoAdd', disabled: !!this.topoBusy, onclick: () => this.pickTopo() }, ...icl(IC.plus, this.topoBusy || (t ? tr('Boshqa fayl') : tr('Toposyomka yuklash'))))));
    box.append(h('span', { class: 't-small' }, tr('DXF: 3D gorizontallar, otmetka nuqtalari yoki otmetka yozuvlari. CSV / TXT: X Y Z yoki N E Z (nuqta raqami bilan ham). Koordinatalar: WGS84 yoki UTM avtomatik; aniqlanmasa — mahalliy tizim.')));
    return box;
  }

  /** 11.12: «Joyiga qoʻyish» oynasi — sputnik ustida s'yomka nuqtalari: sudrash, burish, 2 nuqta; saqlanganda shahar xotirasi */
  private openTopoFit(): void {
    const doc = this.store.doc, t = doc.topo, d = this.topoData;
    if (!t || !d || d.id !== t.id) return;
    openTopoFit({ meta: t, xyz: d.xyz, plan: d.plan, site: doc.site?.rings[0] ?? null,
      onDone: fit => {
        this.run(() => this.store.dispatch({ type: 'setTopoFit', fit }));
        const nt = this.store.doc.topo, cf = nt ? cityFitOf(nt) : null;
        if (cf) { rememberCity(cf); toast(tr('Shu mahalliy tizim eslab qolindi — keyingi s\'yomkalar oʻzi joyiga tushadi')); }
      } });
  }

  /** Atrof (OSM) qatlamlari — ixcham chiplar. 1-qadamda va xaritadagi «Qatlamlar» oynasida bir xil holat. */
  private ctxLayerChips(): HTMLElement {
    const L = this.store.doc.context.layers, has = !!this.ctxMgr.current;
    const names: [keyof typeof L, string, string][] = [['buildings', 'Binolar', '#8a8a86'], ['roads', 'Yoʻllar', '#b9b4a8'], ['rail', 'Temir yoʻl', '#4a4a48'], ['water', 'Suv', '#5b8fc7'], ['green', 'Yashil hududlar', '#7fa865'], ['trees', 'Daraxtlar*', '#4e7d3a'], ['relief', 'Relyef', '#a08a6e']];
    return h('div', { class: 'col', id: 'ctxLayers', style: 'gap:6px' },
      h('div', { class: 'glabel' }, h('span', {}, tr('Atrof qatlamlari')), h('span', {}, 'OSM')),
      h('div', { class: 'chips', role: 'group', 'aria-label': tr('Atrof qatlamlari') }, ...names.map(([k, t, c]) => h('button', { class: 'zchip', type: 'button', style: `--c:${c}`, 'data-ctx-layer': k, 'aria-pressed': !!L[k], disabled: !has,
        onclick: () => { this.run(() => this.store.dispatch({ type: 'setContext', patch: { layers: { [k]: !this.store.doc.context.layers[k] } } })); if (this.pop?.dataset.for === 'layPop') this.refreshPop(); } }, tr(t)))),
      h('span', { class: 't-small' }, tr('* OSM dagi daraxtlar + park va koʻchalar boʻylab taxminiy joylashuv — faqat koʻrinish uchun, hisobda ishlatilmaydi.')));
  }

  /** Tugmadagi narx yozuvi (pullik hisob): «5 t» / «bepul»; egasi va hisob oʻchiq — yoʻq */
  /** Eksport narxi (narx roʻyxati id si, masalan 'mr.dxf'; 'free' — bepul) — narxlar yuklanganda yangilanadi */
  private itag(id: string): HTMLElement {
    const t = itemTag(id);
    return h('span', { class: 'ptag', 'data-itag': id, hidden: !t }, t);
  }
  private ptag(kind: Parameters<typeof priceTag>[0]): HTMLElement | string {
    const t = priceTag(kind);
    return h('span', { class: 'ptag', 'data-ptag': kind, hidden: !t }, t);
  }

  /** Uchastka chegarasini qoʻyish — har qanday maydon bepul (28.10); 3 ga dan kattasi 7-qadamda ochiladi (siteStepOk). */
  private async putSite(rings: LngLat[][], after?: () => void): Promise<void> {
    this.run(() => this.store.dispatch({ type: 'setSite', rings }));
    after?.();
  }
  /** Uchastka toʻliq koʻrinib tursa — kamera tegilmaydi (chizgan joyingizda qoladi); ekrandan chiqsa — moslanadi */
  private fitSiteIfOut(): void {
    const d = this.store.doc, r = d.site?.rings[0]; if (!r?.length) return;
    const f = frame(d.origin), v = this.scene.viewExtent(), hw = this.scene.viewHalfWidth();
    if (r.map(f.toLocal).some(q => Math.abs(q[0] - v.c[0]) > hw * 0.9 || Math.abs(q[1] - v.c[1]) > hw * 0.9 * ((this.el.scene.clientHeight || 1) / (this.el.scene.clientWidth || 1)))) this.scene.frameDoc(d);
  }
  /** Uchastka maydoni, ga (chizilmagan — 0) */
  private siteHa(): number { const r = this.store.doc.site?.rings[0]; return r ? ringAreaM2(r) / 1e4 : 0; }
  /** 7–12-qadamlar: katta uchastka loyihasi ochilganmi (1–6 — doim) */
  private siteStepOk(s: StepDef): boolean { return s.n < PAID_STEP_FROM || siteOk(this.store.doc.id, this.siteHa()); }
  /**
   * Buyruq bilan fasad va tom ham «Fasad va tom» qadamining sharti bilan yoziladi (go dagi qoida): katta uchastkada «Loyihani ochish»,
   * kirmaganga — kirish. `true` — toʻsiq yoʻq. Taklifni koʻrish bepul: shart qabulda soʻraladi.
   */
  private buyruqRuxsat(amallar: AmalX[]): true | Promise<boolean> {
    if (!amallar.some(a => a.amal === 'korinish' || a.amal === 'tom')) return true;
    const s = STEPS.find(x => x.id === 'fasad')!;
    if (this.siteStepOk(s) && !needsLogin(s.id)) return true;
    return (async () => {
      if (!this.siteStepOk(s) && !await siteGate(this.store.doc.id, this.siteHa())) return false;
      return !needsLogin(s.id) || ensureLogin(s.id, tf('«${t}» va keyingi qadamlarda ishlash uchun kiring. Hisob bepul.', { t: tr(s.title) }));
    })();
  }


  /* ===== 10-qadam: Muhandislik tayyorlash — vertikal rejalashtirish (01.12; core/grading.ts, core/gradeplan.ts) ===== */
  private grd: { res: GradeResult | null; doc: Project | null; busy: boolean; on: boolean; err: string } = { res: null, doc: null, busy: false, on: false, err: '' };
  private gradeTerrain(): Terrain | null {
    const b = this.ctxMgr.current; if (!b?.terrain) return null;
    // 10.12: maydonchalar bo'lsa — mavjud yer maydonchasiz relyef (hajm unga nisbatan), maydonchali relyef — qat'iy otmetka (gradePad)
    const t = this.store.doc.pads?.length && this.padMemo?.v === b && this.padMemo.base.terrain ? this.padMemo.base.terrain : b.terrain;
    return { n: t.n, step: t.step, radius: t.radius, c0: frame(this.store.doc.origin).toLocal(t.center), h: t.h };
  }
  private gradePad(): Terrain | null {
    const b = this.ctxMgr.current, t = b?.terrain; if (!t || !this.store.doc.pads?.length || this.padMemo?.v !== b) return null;
    return { n: t.n, step: t.step, radius: t.radius, c0: frame(this.store.doc.origin).toLocal(t.center), h: t.h };
  }
  private runGrade(): void {
    const t = this.gradeTerrain(); if (!t || this.grd.busy) return;
    this.grd.busy = true; this.grd.err = ''; this.renderPanel();
    setTimeout(() => {   // avval «Hisoblanmoqda…» chiziladi
      const doc = this.store.doc;
      try { this.grd.res = gradeProject(doc, t, this.gradePad()); this.grd.doc = doc; track('mr/grade', true); }
      catch (e) { this.grd.res = null; this.grd.err = (e as Error).message; }
      this.grd.busy = false;
      if (this.step.id === 'muhandis') { this.showGrade(!!this.grd.res); this.renderPanel(); }
    }, 30);
  }
  /** 05.12 (qayta sinov N8): vertikal reja bepul va deterministik — yoʻq yoki eskirgan boʻlsa shu yerda qayta hisoblanadi.
   *  Varaqlar, albom, Excel va smeta varagʻi doim joriy loyihaga mos natija bilan chiqadi (jim «hisoblanmagan» yoki eski hajm emas). */
  private freshGrade(): boolean {
    const doc = this.store.doc; if (!doc.site) return false;
    if (this.grd.res && this.grd.doc === doc) return true;
    const t = this.gradeTerrain(); if (!t) return false;
    try { this.grd.res = gradeProject(doc, t, this.gradePad()); this.grd.doc = doc; this.grd.err = ''; return true; } catch (e) { this.grd.err = (e as Error).message; return false; }
  }
  /** Atrof (relyef) yuklangach — loyiha ochilganda vertikal reja bir marta oʻzi hisoblanadi (oldin sahifa yangilansa yoʻqolardi) */
  private autoGrade(): void {
    if (this.grd.res || !this.store.doc.site || !this.gradeTerrain()) return;
    setTimeout(() => { if (this.grd.res || this.grd.busy) return; if (this.freshGrade()) { this.renderPanel(); this.renderKpi(); } }, 400);
  }
  /** 02.12: vertikal reja → meʼyoriy reyestr (core/graderules). Hisob bu yerda bajarilmaydi (relyef va ~1 s) — 10-qadam yoki varaq natijasi */
  private gradeRuleRows(): Result[] {
    const doc = this.store.doc;
    if (!doc.site) return [];
    if (!this.grd.res) return gradeRules(null, false, this.gradeTerrain() ? undefined : 'Relyef yuklanmagan — 1-qadamda atrofni yuklang, keyin 10-qadamda hisoblang.');
    return gradeRules(this.grd.res, this.grd.doc !== doc);
  }
  private showGrade(on: boolean): void {
    this.grd.on = on && !!this.grd.res;
    if (this.grd.on) { const c = gradeCells(this.grd.res!); this.scene.setGroundMap(c.pts, c.cols, c.cell); } else this.scene.setGroundMap(null);
    this.scene.setPadsOn(this.step.id === 'muhandis', this.step.id === 'muhandis' && !this.grd.on);
  }
  /** 01.12: varaqlar uchun vertikal reja natijasi. Hali hisoblanmagan boʻlsa — shu yerda bir marta hisoblanadi (relyef va uchastka boʻlsa);
   *  loyiha keyin oʻzgargan boʻlsa — eski natija «qayta hisoblang» belgisi bilan (har chizishda qayta hisoblanmaydi) */
  private gradeSheet(): SheetCtx['grade'] {
    const doc = this.store.doc;
    if (!doc.site) return { err: 'Vertikal reja: avval uchastka chegarasini chizing (1-qadam)' };
    if (!this.gradeTerrain() && !this.grd.res) return { err: 'Relyef yuklanmagan — 1-qadamda atrofni yuklang (relyef qatlami bilan)' };
    this.freshGrade();
    return this.grd.res ? sheetGrade(this.grd.res, this.grd.doc !== doc) : null;
  }
  private muhandisPanel(body: HTMLElement): void {
    const doc = this.store.doc, G = this.grd, uz = this.normSet() === 'UZ';
    body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Relyef va yer ishlari'))));
    if (!doc.site) { body.append(h('p', { class: 't-small', id: 'gradeNoSite' }, tr('Avval uchastka chegarasini chizing (1-qadam).'))); return; }
    if (!this.gradeTerrain()) { body.append(h('p', { class: 't-small', id: 'gradeNoRelief' }, tr('Relyef yuklanmagan: 1-qadamda atrofni yuklang (relyef qatlami bilan)'))); return; }
    body.append(this.padsBlock());   // 09.12: relyef tahriri — maydonchalar (terrasa), vertikal rejadan oldin
    const s = gradeSet(doc), lim = surfLimits(s), set = (patch: Partial<typeof s>) => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { grade: { ...(doc.settings.grade ?? {}), ...patch } } }));
    const unit = s.unit === 'foiz' ? '%' : '‰';
    body.append(
      h('div', { class: 'field' }, h('label', {}, tr('Tuproq')),
        h('select', { class: 'input', id: 'gradeSoil', 'aria-label': tr('Tuproq'), onchange: (e: Event) => set({ soil: (e.target as HTMLSelectElement).value as typeof s.soil }) }, ...SOILS.map(k => h('option', { value: k, selected: s.soil === k }, tr(SOIL_NAME[k]))))),
      h('div', { class: 'field' }, h('label', {}, `${tr('Yillik yogʻin')}, mm`),
        h('div', { class: 'seg sm', role: 'group', id: 'gradeRain', 'aria-label': tr('Yillik yogʻin') }, ...RAIN_COLS.map((t, i) => h('button', { 'aria-pressed': s.rain === i, 'data-rain': i, onclick: () => set({ rain: i as 0 | 1 | 2 | 3 }) }, t)))),
      h('div', { class: 'group flat', style: 'padding:10px 12px;display:flex;flex-direction:column;gap:6px' },
        h('span', { class: 'num', id: 'gradeLim', style: 'font-size:13px;font-weight:600' }, `${tr('Sath nishabi')}: ${lim.raw[0] === lim.raw[1] ? fmt(lim.raw[0]) : `${fmt(lim.raw[0])}–${fmt(lim.raw[1])}`} ${unit}`),
        uz ? h('span', { class: 'norm' }, svgIcon(IC.book), 'ShNQ 2.07.01-23 · 601-band, 55-jadval') : '',
        uz ? h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 't-small grow' }, tr('55-jadval birligi')),
          h('div', { class: 'seg sm', role: 'group', id: 'gradeUnit', 'aria-label': tr('55-jadval birligi') }, ...(['promille', 'foiz'] as const).map(u => h('button', { 'aria-pressed': s.unit === u, 'data-unit': u, onclick: () => set({ unit: u }) }, u === 'foiz' ? '%' : '‰')))) : '',
        uz ? h('span', { class: 't-small', id: 'gradeUnitNote' }, tr('Meʼyor matnida «foiz» yozilgan, lekin qiymatlar promillega mos (346-band bilan solishtirilgan) — ilovada ‰ deb talqin qilingan. Rasmiy tushuntirish boʻlsa, almashtiring.')) : ''),
      h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 't-small grow' }, tr('Nolli balans: qazish = toʻkish')), sw({ id: 'gradeBal', label: tr('Nolli balans: qazish = toʻkish'), on: s.balance, onchange: v => set({ balance: v }) })),
      h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 't-small grow' }, tr('Zichlanishga tuzatish (toʻkiladigan grunt)')),
        stepper({ id: 'gradeK', label: tr('Zichlanishga tuzatish (toʻkiladigan grunt)'), min: 1, max: 1.3, step: 0.01, value: s.compact, onchange: v => set({ compact: Math.round(v * 100) / 100 }) })),
      h('button', { class: 'btn btn-primary btn-block', id: 'gradeGo', disabled: G.busy, onclick: () => this.runGrade() }, G.busy ? kutYoz(tr('Hisoblanmoqda…')) : tr('Hisoblash')));
    if (G.err) body.append(h('p', { class: 't-small', role: 'alert', style: 'color:var(--bad)' }, G.err));
    const r = G.res;
    if (r) {
      const o = r.out, stale = G.doc !== doc, tot = o.cut + o.fill, diff = tot > 0 ? Math.abs(o.fill * r.set.compact - o.cut) / tot * 100 : 0;
      const row = (id: string, k: string, v: string) => h('div', { class: 'li', id }, h('span', { class: 'k' }, k), h('b', { class: 'num' }, v));
      const W = (k: string) => o.warns.filter(w => w.kind === k);
      const flat = W('street-flat').length, sc = W('street-cut'), ed = W('edge-drop')[0], st = W('surf-steep')[0];
      body.append(h('div', { class: 'col', id: 'gradeRes', 'data-stale': String(stale) },
        h('div', { class: 'row', style: 'gap:6px;align-items:center' }, h('b', { style: 'font-size:12.5px' }, tr('Yer ishlari')), h('span', { class: 'chip na', id: 'gradeApprox', title: tr('Relyef — ochiq maʼlumot (≈ 30 m), toʻr qadami 10–20 m. Ishchi hajm uchun toposyomka kerak.') }, tr('taxminiy'))),
        stale ? h('span', { class: 't-small', id: 'gradeStale', style: 'color:var(--warn)' }, tr('Loyiha oʻzgargan — qayta hisoblang.')) : '',
        h('div', { class: 'group' },
          row('gradeCut', `${tr('Qazish')}, m³`, fmt(o.cut)), row('gradeFill', `${tr('Toʻkish')}, m³`, fmt(o.fill)),
          row('gradeNet', `${tr('Balans (toʻkish − qazish)')}, m³`, `${o.net > 0 ? '+' : ''}${fmt(o.net)}`),
          row('gradeDiff', tr('Qazish va toʻkish farqi'), `${fmt(diff, 1)} %${diff <= 5 ? ` · ${tr('nolli balans')}` : ''}`),
          row('gradeMax', `${tr('Eng chuqur qazish / eng baland toʻkish')}, m`, `${fmt(o.maxCut, 2)} / ${fmt(o.maxFill, 2)}`),
          row('gradeShift', `${tr('Balans uchun surilish')}, m`, `${o.shift > 0 ? '+' : ''}${fmt(o.shift, 2)}`),
          row('gradeArea', `${tr('Hisob maydoni')}, ${tr('ga')}`, fmt(o.area / 1e4, 2))),
        r.inp.fixed ? h('span', { class: 't-small', id: 'gradeTot' }, tr('Hajmlar maydonchalar bilan birga: terrasa va otkoslar qatʼiy, qolgan sirt ularga moslab tekislangan.')) : '',
        h('div', { class: 'leg' }, ...GRADE_BINS.map(([, c, t]) => h('div', {}, h('i', { style: `background:#${c.toString(16).padStart(6, '0')}` }), h('span', {}, tr(t))))),
        (flat || sc.length || ed || st) ? h('div', { class: 'col', id: 'gradeWarn', style: 'gap:4px' },
          flat ? h('span', { class: 't-small' }, tf('Koʻchaning ${n} boʻlagida boʻylama qiyalik 4 ‰ dan kam — suv oqishi uchun arrasimon profil va yomgʻir qabul qilgich kerak.', { n: flat })) : '',
          sc.length ? h('span', { class: 't-small' }, tf('Koʻcha otmetkasi relyefdan ${v} m gacha chetlashgan (${n} boʻlak) — eng katta qiyalik chegarasi sabab.', { v: fmt(Math.max(...sc.map(w => w.v)), 1), n: sc.length })) : '',
          ed ? h('span', { class: 't-small' }, tf('Koʻcha chetida daha bilan ${v} m gacha balandlik farqi — qiyalik yoki tirgak devor kerak.', { v: fmt(ed.v, 1) })) : '',
          st ? h('span', { class: 't-small' }, tf('Sirt nishabi ayrim joyda chegaradan yuqori (${v} ‰).', { v: fmt(st.v * 1000) })) : '') : '',
        h('button', { class: 'btn btn-sm btn-ghost', id: 'gradeLayer', onclick: () => { this.showGrade(!G.on); this.renderPanel(); } }, tr(G.on ? 'Xaritani yashirish' : 'Xaritada koʻrsatish'))));
    }
    body.append(h('details', { class: 'how' }, h('summary', {}, svgIcon(IC.info), tr('Usul va cheklovlar')), h('div', { class: 'col' },
      h('span', {}, tr('Koʻcha oʻqlari relyefga eng yaqin, boʻylama qiyaligi toifa chegarasidan oshmaydigan qilib olinadi. Daha sirti — relyefga eng yaqin, nishabi jadval oraligʻida; berk pastliklar toʻldiriladi, suv koʻchaga yoki uchastka chetiga oqadi. Bino ostida — tekis maydoncha. Balans yoqilsa butun sirt bir tekis suriladi, chet mavjud yerga ulanadi.')),
      h('span', {}, tr('Cheklovlar: relyef — ochiq maʼlumot, hajmlar taxminiy; terrasa va tirgak devorlar hisoblanmaydi — tabiiy nishabi katta hududda hajm oshib ketadi; bino yerosti qismi va yoʻl toʻshamasi siqib chiqargan grunt hisobga olinmagan; tuproq turi — andoza, geologik izlanish bilan aniqlanadi (590-band).')))));
  }

  /** 02.12: yiriklashtirilgan smeta (core/cost.ts) — «Muhandislik tayyorlash» qadamida, vertikal rejadan keyin. Hajmlar loyihadan, narxlar narx kitobidan;
   *  foydalanuvchi narxi, kurs, hudud koeffitsiyenti, svay va ustamalar `settings.cost` da saqlanadi. Narx kitobi — Oʻzbekiston bozori uchun */
  private costOpen = false;
  /** 04.12: «Yiriklashtirilgan smeta» varagʻi uchun — paneldagi bilan bitta hisob (vertikal reja hisoblangan boʻlsa — yer ishlari bilan) */
  private costSheetIn(fresh = true): CostSheetIn {
    const doc = this.store.doc;
    // 09.12 (X1): xorijda ham — narx kitobi × ICP koeffitsiyenti (`cost.ts intlBook`)
    if (fresh) this.freshGrade();   // 05.12: varaq, albom va Excel smetasi — joriy vertikal reja bilan (panel — oxirgi hisob, «eskirgan» belgisi bilan)
    const e = projectEstimate(doc, deriveMemo(doc), doc.settings.cost ?? {}, this.costIn());
    return e.lines.length ? e : { err: 'Hisoblanadigan hajm yoʻq: avval bino yoki koʻcha joylang.' };
  }
  /** 04.12 (4b): tushum va foyda — smeta (investor ulushi) ustiga; panel, «Moliyaviy natija» varagʻi va Excel uchun bitta hisob */
  private feasIn(): FeasSheetIn {
    const e = this.costSheetIn(); if (!e || 'err' in e) return e;
    const doc = this.store.doc, fs = doc.settings.cost?.feas ?? {}, f = feasibility(e, feasQuantities(doc, deriveMemo(doc)), fs);
    return { ...f, flow: cashflow(e, f, stageGfa(doc), fs.flow ?? {}) };
  }
  /** 04.12 (egasi: «tahlillardan ham olgin SWOT uchun»): SWOT faktlari — hisoblar (derive, meʼyorlar, smeta, tushum, oqim, sezgirlik)
   *  va tahlillar (xizmat radiusi, cheklov zonalari, koʻchirish, vertikal reja, yuza qizishi, suv toʻplanish xavfi). Hisoblanmagan tahlil kiritilmaydi */
  private swotFacts(): SwotFacts | null {
    const doc = this.store.doc, e = this.costSheetIn(); if (!e || 'err' in e) return null;
    const D = this.last?.d ?? deriveMemo(doc), F: SwotFacts = { siteHa: D.siteHa, seismic: doc.settings.seismic };
    // 04.12 (sinov 44-band): OSM yuklanmagan xizmat — «0 %» emas, maʼlumot yoʻq: SWOT ga kirmaydi (panelda «yuklanmadi» bilan bir xil shart)
    const S = this.svc, miss: string[] = [];
    if (S.res && S.buildings === doc.buildings) F.svc = S.res.filter(r => S.poi || r.sources > 0).map(r => ({ name: svcDef(r.kind).name, share: r.share }));
    else miss.push('Xizmat radiuslari');
    if (S.res && !S.poi) miss.push('OSM xizmat obyektlari (yuklanmadi)');
    F.market = this.normSet() === 'UA' ? 'other' : bozorJoy(doc, this.distLive());
    // 22.12: joy, bosh reja, havo ELU va zichlik faktlari — hujjatdan. Bozor qoʻlda «Toshkent shahri» deb tanlangan boʻlsa, viloyat bozori bandlari kirmaydi
    Object.assign(F, joyFakt(doc, D)); if (F.market === 'city') delete F.viloyat;
    const dr = demoRow(this.distLive());
    // 04.12 (sinov 43-band): ehtiyoj — meʼyorlar roʻyxatidagi bilan bir xil (ShNQ 2.07.01-23, 5-ilova, quyi chegara), demografik baho emas
    void dr; F.social = this.normSet() === 'UA' ? [] : [{ name: 'Maktab', need: Math.ceil(D.population * 0.165 - 1e-6), cap: D.schoolCap }, { name: 'MTM (bogʻcha)', need: Math.ceil(D.population * 0.07 - 1e-6), cap: D.mtmCap }];
    F.parking = { req: D.parkingReq, prov: D.parkingProv };
    if (doc.limits?.length) { const L = limitZones(doc), ha = (mp: XY[][][]) => mp.reduce((t, p) => t + Math.abs(area(p[0])) - p.slice(1).reduce((u, h2) => u + Math.abs(area(h2)), 0), 0) / 1e4;
      F.limits = { hardHa: Math.min(D.siteHa, ha(L.hard)), softHa: Math.min(D.siteHa, L.soft.reduce((t, z) => t + ha(z.polys), 0)), waterHa: L.water.reduce((t, z) => t + ha(z.polys), 0) }; }
    // 22.12: loyihada «atrof yuklangan» deb saqlangan, lekin bu safar kelmagan (server, tarmoq) yoki binolar qatlami oʻchiq boʻlsa — «koʻchiriladigan aholi yoʻq» deyilmaydi
    if (doc.context.loaded) { const bor = this.scene.hasContext && doc.context.layers.buildings; F.demo = kochirishFakt(bor, bor ? this.comp() : null); if (!bor) miss.push('Mavjud binolar'); }
    if (this.grd.res) F.grade = { cut: this.grd.res.out.cut, fill: this.grd.res.out.fill };
    { const gs = gpSummary(doc.gpSite, D.siteHa * 1e4); if (gs && gs.bad.length && doc.site && doc.gpSite?.site === siteSig(doc.site)) F.genplan = { badShare: gs.badShare, zona: gpLabel(gs.bad[0].zona), ...(gs.bad[0].strategiya ? { strategiya: gpLabel(gs.bad[0].strategiya) } : {}) }; }
    { const n = (doc.limits ?? []).filter(l => l.kind === 'elu' && isActive(l)).length; if (n && F.limits && F.limits.hardHa > 0) F.elu = n; }
    // 04.12 (sinov 43-band): meʼyorlar roʻyxati va pastki nishondagi bilan bir xil saralash (toʻplam va oʻchirilgan qoidalar)
    const res = this.last ? this.allRules(true) : undefined; if (res?.length && this.normSet() === 'UZ') { F.norms = { fail: res.filter(r => r.status === 'fail').length, review: res.filter(r => r.status === 'review').length, pass: res.filter(r => r.status === 'pass').length }; const y = yashilFakt(res); if (y) F.green = y; }
    if (this.heatCache?.stat) F.heat = this.heatCache.stat; else miss.push('Yuza qizishi');
    if (!this.grd.res) miss.push('Vertikal reja');
    const HC = this.hydroCache, site = doc.site?.rings.map(r => r.map(frame(doc.origin).toLocal));
    if (!HC) miss.push('Suv bosish xavfi (HAND)');
    if (HC && site) { let n = 0, a = 0; const { hy, g, c0 } = HC; for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) { const p: XY = [-g.radius + i * g.step + c0[0], -g.radius + j * g.step + c0[1]]; if (!pointIn(p, site)) continue; n++; if (hy.hand[j * g.n + i] < 1) a++; } if (n) F.hand = { low: a / n }; }
    const fs = doc.settings.cost?.feas ?? {}, f = feasibility(e, feasQuantities(doc, D), fs), st = stageGfa(doc), sn = sensitivity(e, f, st, fs.flow ?? {});
    const fl = cashflow(e, f, st, fs.flow ?? {}), fe = cashflow(e, f, st, { ...(fs.flow ?? {}), escrow: true });
    if (miss.length) F.missing = miss;
    F.econ = { mRev: f.mRev, priceBreak: sn.priceBreak, costBreak: sn.costBreak, peak: fl.peak, peakEscrow: fe.peak, escrowOn: fl.escrow, T: f.T.mid, cls: CLASS0[e.cls].n, clsId: e.cls, complete: f.complete, stages: st.length, ...(f.park.share != null ? { park: { share: f.park.share, sold: f.park.sold } } : {}) };
    return F;
  }
  private swotIn(fresh = true): SwotSheetIn {
    const e = this.costSheetIn(fresh); if (!e || 'err' in e) return e;
    const F = this.swotFacts(); return F ? swot(F, this.store.doc.settings.cost?.swot ?? {}) : null;
  }
  /** 04.12: SWOT — Lab taklifi; bandni yashirish va oʻz bandini qoʻshish (`settings.cost.swot`) */
  private swotOpen = false;
  private swotBlock(mut: (fn: (c: CostSet) => void) => void): HTMLElement | string {
    const W = this.swotIn(false); if (!W || 'err' in W) return '';
    const set: SwotSet = this.store.doc.settings.cost?.swot ?? {};
    const upd = (fn: (x: SwotSet) => void) => mut(c => { const x: SwotSet = JSON.parse(JSON.stringify(c.swot ?? {})); fn(x); if (x.off && !x.off.length) delete x.off; if (x.add && !x.add.length) delete x.add; if (Object.keys(x).length) c.swot = x; else delete c.swot; });
    const list = h('details', { class: 'how', id: 'swotList' }, h('summary', {}, svgIcon(IC.info), tr('Bandlar: yashirish va qoʻshish')), h('div', { class: 'col', style: 'gap:8px' },
      ...SWOT_Q.map(q => h('div', { class: 'col', 'data-q': q, style: 'gap:4px' }, h('b', { style: 'font-size:12px' }, `${q} · ${tr(SWOT_NAME[q])}`),
        ...W.q[q].map(it => h('div', { class: 'row', style: 'gap:6px;align-items:flex-start' }, h('span', { class: 't-small grow', 'data-swot': it.k }, swotText(it, tr)),
          h('button', { class: 'btn btn-sm', 'data-off': it.k, title: tr(it.user ? 'Oʻchirish' : 'Yashirish'), onclick: () => upd(x => { if (it.user) { const i = Number(it.k.split(':')[1]); x.add = (x.add ?? []).filter((_, j) => j !== i); } else x.off = [...new Set([...(x.off ?? []), it.k])]; }) }, '×'))),
        h('input', { type: 'text', class: 'input', id: `swotAdd-${q}`, placeholder: tr('Oʻz bandingiz — Enter'), 'aria-label': `${tr(SWOT_NAME[q])} — ${tr('Oʻz bandingiz — Enter')}`,
          onkeydown: (ev: KeyboardEvent) => { const el = ev.target as HTMLInputElement; if (ev.key === 'Enter' && el.value.trim()) { const t = el.value.trim(); upd(x => { x.add = [...(x.add ?? []), { q, t }]; }); } } }))),
      (set.off?.length ?? 0) ? h('button', { class: 'btn btn-sm', id: 'swotReset', onclick: () => upd(x => { delete x.off; }) }, tf('Yashirilganlarni qaytarish (${n})', { n: set.off!.length })) : '')) as HTMLDetailsElement;
    list.open = this.swotOpen; list.addEventListener('toggle', () => { this.swotOpen = list.open; });
    return h('div', { class: 'col', id: 'swotRes', style: 'gap:6px' }, h('b', { style: 'font-size:12.5px' }, tr('SWOT tahlili')),
      h('div', { class: 'group' }, ...SWOT_Q.map(q => h('div', { class: 'li', id: `swot-${q}` }, h('span', { class: 'k' }, tr(SWOT_NAME[q])), h('b', { class: 'num' }, String(W.q[q].length))))),
      W.missing.length ? h('span', { class: 't-small', id: 'swotMiss' }, tf('Hisoblanmagan tahlillar: ${a} — ular hisoblangach SWOT oʻzgaradi.', { a: W.missing.map(x => tr(x)).join(', ') })) : '',
      list);
  }
  /** 04.12 (4d): sezgirlik — xuddi shu smeta va tushumdan */
  private sensIn(): SensSheetIn {
    const e = this.costSheetIn(); if (!e || 'err' in e) return e;
    const doc = this.store.doc, fs = doc.settings.cost?.feas ?? {}, f = feasibility(e, feasQuantities(doc, deriveMemo(doc)), fs);
    return sensitivity(e, f, stageGfa(doc), fs.flow ?? {});
  }
  /** 08.12 (egasi: TIA rejimi): iqtisodiy qism yuqori darajada — xarajat 6 satrda, tushum, foyda, rentabellik. Yangi loyihalar sukutda TIA
   *  (main.ts), eski loyihalarda `mode` yoʻq — «Batafsil» (avvalgidek). Hisob bitta: TIA satrlari batafsil smetadan yigʻiladi */
  private tiaMode(): boolean { return this.store.doc.settings.cost?.mode === 'tia'; }
  private tiaIn(): TiaSheetIn {
    const e = this.costSheetIn(); if (!e || 'err' in e) return e;
    const doc = this.store.doc, f = feasibility(e, feasQuantities(doc, deriveMemo(doc)), doc.settings.cost?.feas ?? {});
    return { t: tia(e, f), f, stages: stageSums(doc) };
  }
  /** 17.12 (albom, prototip): yangi uslubdagi TIA sahifalari uchun hisoblar — panel va varaqlardagi bilan bitta */
  private albomIn(): AlbomIn | null {
    const e = this.costSheetIn(); if (!e || 'err' in e) return null;
    const doc = this.store.doc, fs = doc.settings.cost?.feas ?? {}, f = feasibility(e, feasQuantities(doc, deriveMemo(doc)), fs), st = stageGfa(doc);
    const W = this.swotIn(false), sw = W && !('err' in W) ? albomSwot(W) : null;
    return { doc, e, f, fl: cashflow(e, f, st, fs.flow ?? {}), fe: cashflow(e, f, st, { ...(fs.flow ?? {}), escrow: true }), sums: stageSums(doc), sens: sensitivity(e, f, st, fs.flow ?? {}),
      swot: sw ? SWOT_Q.map(k => ({ k, items: sw.q[k].map(it => swotText(it, tr)) })) : null, missing: sw ? sw.missing : [] };
  }
  /** 04.12 (4a): smetaga kiruvchi tashqi hisoblar — vertikal reja (yer ishlari) va koʻchirish (compensation.ts, $) */
  private costIn(): CostIn {
    const G = this.grd, pt = this.padTotals(), o: CostIn = G.res ? { cut: G.res.out.cut, fill: G.res.out.fill } : pt ? { cut: pt.cut, fill: pt.fill } : {};   // 10.12: vertikal reja maydonchalarni o'z ichiga oladi; hisoblanmagan bo'lsa — faqat maydonchalar
    const R = this.scene.inSite.length ? this.comp() : null;
    if (R) o.comp = { usd: R.missing.length ? null : R.total, area: R.rows.reduce((t, r) => t + r.floorArea, 0) };
    return o;
  }
  /** 04.12 (4a): yumshoq xarajat foizlari — kompaniya sozlamasi (shu brauzerda; barcha loyihalarga qoʻlda qoʻllanadi) */
  private static COST_CO = 'archemistry.costCompanyPct';
  private costCompany(): CostSet['pct'] | null { try { const v = JSON.parse(localStorage.getItem(Editor.COST_CO) ?? 'null'); return v && typeof v === 'object' ? v : null; } catch { return null; } }
  private costPanel(body: HTMLElement): void {
    const doc = this.store.doc;
    body.append(h('div', { class: 'glabel', style: 'margin-top:14px' }, h('span', {}, tr('Narx — yiriklashtirilgan smeta'))));
    const cs: CostSet = doc.settings.cost ?? {}, today = new Date().toISOString().slice(0, 10);
    const e = projectEstimate(doc, deriveMemo(doc), cs, this.costIn());
    // 09.12 (X1; egasi 08.12 «xorijda hech boʻlmaganda feasibility darajasida»): xorijiy loyiha — narxlar qayerdan
    if (e.intl) {
      const I = e.intl, L = getLang(), c = (L === 'uz' && COUNTRY_UZ[I.country]) || (() => { try { return new Intl.DisplayNames([L], { type: 'region' }).of(I.country) ?? I.country; } catch { return I.country; } })();
      body.append(h('p', { class: 't-small note', id: 'costIntl' }, I.k != null
        ? tf('Xorijiy loyiha (${c}): narxlar — Lab narx kitobi × ${k} (qurilish narxi darajasi, Jahon banki ICP ${y}; P). Sotuv narxi, turargoh va yer — oʻz qiymatingiz; kiritilmasa natija — xarajat va zararsizlik narxi.', { c, k: I.k.toFixed(2).replace('.', ','), y: I.at })
        : tf('Xorijiy loyiha (${c}): bu mamlakat uchun ICP qurilish narxi darajasi yoʻq — narxlarni oʻzingiz kiriting.', { c })));
    }
    if (!e.lines.length) { body.append(h('p', { class: 't-small', id: 'costEmpty' }, tr('Hisoblanadigan hajm yoʻq: avval bino yoki koʻcha joylang.'))); return; }
    // 08.12 (egasi: TIA rejimi): «TIA» — yuqori daraja (6 satr, tushum, foyda); «Batafsil» — narx kitobi, pul oqimi va sezgirlik. Hisob bitta
    const isTia = cs.mode === 'tia';
    // 05.12 (qayta sinov N8): yer ishlari smetaga jim tushib qolmasin — yoʻq yoki eskirgan boʻlsa aytiladi
    // 08.12: smeta alohida qadamda (11) — vertikal reja 10-qadamda, oʻtish tugmasi bilan
    { const G = this.grd, t = !G.res ? (this.gradeTerrain() ? 'Yer ishlari hali hisoblanmagan — 10-qadam «Muhandislik tayyorlash»da «Hisoblash».' : 'Yer ishlari smetada yoʻq: relyef yuklanmagan (1-qadam).')
        : G.doc !== doc ? 'Yer ishlari oldingi vertikal reja boʻyicha — loyiha oʻzgargan: 10-qadamda «Hisoblash» (varaq va albomda oʻzi yangilanadi).' : '';
      const mu = STEPS.find(x => x.id === 'muhandis')!;
      if (t) body.append(h('div', { class: 'note warn', id: 'costGradeNote' }, h('span', {}, tr(t)), this.gradeTerrain() ? h('button', { class: 'btn btn-sm', id: 'costGradeGo', style: 'margin-top:6px', onclick: () => this.go(mu) }, `${mu.n} · ${tr(mu.title)}`) : '')); }
    const mut = (f: (c: CostSet) => void) => {
      const c: CostSet = JSON.parse(JSON.stringify(this.store.doc.settings.cost ?? {})); f(c);
      if (c.prices && !Object.keys(c.prices).length) delete c.prices; if (c.pct && !Object.keys(c.pct).length) delete c.pct;
      this.run(() => this.store.dispatch({ type: 'setSettings', patch: { cost: Object.keys(c).length ? c : undefined } }));
    };
    const UZS = { mlrd: 'mlrd soʻm', mln: 'mln soʻm', ming: 'ming soʻm', '': 'soʻm' } as const, USD = { mlrd: 'mlrd $', mln: 'mln $', ming: 'ming $', '': '$' } as const;
    // 09.12 (X2; metodika 1-boʻlim): xorijda asosiy valyuta — dollar: «soʻm» qiymatlar dollarga oʻtkazib koʻrsatiladi (hisob soʻmda, kurs — loyiha kursi)
    const xr = e.intl ? e.rate : 0, uzs = (t: Tri, cur: 'uzs' | 'usd'): string => fmtR(t, cur);
    const rng = (t: Tri, cur: 'uzs' | 'usd'): string => (xr && cur === 'uzs' ? fmtR({ lo: t.lo / xr, mid: t.mid / xr, hi: t.hi / xr }, 'usd') : fmtR(t, cur));
    const fmtR = (t: Tri, cur: 'uzs' | 'usd'): string => {
      const sc = moneyScale(t.hi), top = t.hi / sc.div, d = sc.div === 1 ? 0 : top >= 100 ? 0 : top >= 10 ? 1 : 2, a = fmt(t.lo / sc.div, d), b = fmt(t.hi / sc.div, d), u = cur === 'uzs' ? UZS[sc.unit] : USD[sc.unit];
      return `${a === b ? a : `${a}–${b}`} ${u === '$' ? u : tr(u)}`;
    };
    const one = (v: number, cur: 'uzs' | 'usd') => rng({ lo: v, mid: v, hi: v }, cur);
    const row = (id: string, k: string, v: string) => h('div', { class: 'li', id }, h('span', { class: 'k' }, k), h('b', { class: 'num' }, v));
    const num = (ev: Event) => parseFloat((ev.target as HTMLInputElement).value.replace(',', '.'));
    const vat = e.pct.find(p => p.k === 'qqs');
    // 10.12 (egasi «ok», maket): bandlar — boʻlim qatorini bosib (narx kitobi oʻrniga); obodonlashtirish — guruhlangan blokda
    // 11.12 (egasi «yahshi goya»): ochiq guruh — rejada oʻz rangida (TIK va boshqa qadamda — yoʻq)
    this.scene.setFocusAreas(null);
    const cu = { rng, one, xr, today, mut }, ob = obodSummary(e), obIn = ob ? { ...cu, ob, goSoil: () => this.go(STEPS.find(x => x.id === 'yashil')!),
      onSel: (g: { id: ObodGid; color: string } | null) => this.scene.setFocusAreas(g ? obodAreas(doc, this.scene.yardsOf(doc))[g.id] ?? null : null, g ? parseInt(g.color.slice(1), 16) : undefined) } : null;
    // 10.12: narx kitobidan faqat ustamalar qoldi — bandlar boʻlimlar roʻyxatida
    const book = h('details', { class: 'how', id: 'costPctBox' }, h('summary', {}, svgIcon(IC.info), tr('Ustamalar, %')),
      h('div', { class: 'col', style: 'gap:10px' },
        h('div', { class: 'col', id: 'costPct', style: 'gap:6px' },
          ...e.pct.filter(p => p.k !== 'qqs').map(p => h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 't-small grow' }, tr(p.n), p.sample ? h('span', { class: 'chip na', 'data-sample': p.k, style: 'margin-left:6px', title: tr(p.src) }, tr('namuna')) : ''),
            h('input', { type: 'number', class: 'input', id: `costPct-${p.k}`, min: '0', max: '100', step: 'any', style: 'width:84px;flex:none', placeholder: p.on ? '—' : tr('oʻchiq'), 'aria-label': tr(p.n), value: p.pct == null ? '' : String(p.pct),
              onchange: (ev: Event) => { const v = num(ev); mut(c => { c.pct = { ...(c.pct ?? {}) }; if (v >= 0 && v <= 100) c.pct[p.k] = { pct: v }; else delete c.pct[p.k]; }); } }))),
          vat ? h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 't-small grow' }, `${tr('QQS qoʻshilsin')} (${fmt(vat.pct ?? 0)} %)`),
            sw({ id: 'costVat', label: tr('QQS qoʻshilsin'), on: vat.on, onchange: v => mut(c => { c.pct = { ...(c.pct ?? {}) }; if (v) c.pct.qqs = { on: true }; else delete c.pct.qqs; }) })) : '',
          h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' },
            h('button', { class: 'btn btn-sm', id: 'costCoSave', disabled: !cs.pct, onclick: () => { try { localStorage.setItem(Editor.COST_CO, JSON.stringify(cs.pct ?? {})); toast(tr('Foizlar kompaniya sozlamasi sifatida saqlandi')); } catch { toast(tr('Saqlab boʻlmadi')); } this.renderPanel(); } }, tr('Kompaniya sozlamasi sifatida saqlash')),
            (() => { const co = this.costCompany(); return co && Object.keys(co).length ? h('button', { class: 'btn btn-sm', id: 'costCoApply', onclick: () => mut(c => { c.pct = { ...(c.pct ?? {}), ...co }; }) }, tr('Kompaniya foizlarini qoʻllash')) : ''; })()),
          h('span', { class: 't-small' }, tr('Yumshoq xarajat foizlari Toshkent uchun manbasiz — sukutda boʻsh. Kompaniyangiz foizlarini bir marta kiritib saqlang, keyingi loyihalarda qoʻllang.'))))) as HTMLDetailsElement;
    book.open = this.costOpen; book.addEventListener('toggle', () => { this.costOpen = book.open; });
    // 11.12: «toggle» hodisasi kechikib keladi — shu orada panel qayta chizilsa (foiz kiritilib Tab), quti yopilib qolardi; bosilgan zahoti saqlanadi
    book.querySelector('summary')?.addEventListener('click', () => { this.costOpen = !book.open; });
    const f = feasibility(e, feasQuantities(doc, deriveMemo(doc)), cs.feas ?? {});
    body.append(
      h('div', { class: 'field', id: 'costModeF' },
        h('div', { class: 'seg sm seg-flex', role: 'group', id: 'costMode', 'aria-label': tr('Iqtisodiy hisob darajasi') }, ...([['tia', 'TIK'], ['batafsil', 'Batafsil hisob']] as const).map(([m, t]) =>
          h('button', { 'aria-pressed': (isTia ? 'tia' : 'batafsil') === m, 'data-mode': m, onclick: () => mut(c => { c.mode = m; }) }, tr(t)))),
        h('span', { class: 't-small', id: 'costModeNote' }, tr(isTia ? 'TIK: texnik-iqtisodiy koʻrsatkichlar (НЦС tuzilishi) — xarajat satrlari, tushum, foyda va rentabellik. Koʻchirish va tutash koʻchalar kirmaydi, inshootdagi turargoh — 29-jadval talabi boʻyicha. Narx kitobi, pul oqimi va sezgirlik — «Batafsil hisob» da.' : 'Batafsil hisob: narx kitobi, bandlar, pul oqimi va sezgirlik. Koʻchirish, tutash koʻchalar va chizilgan turargoh toʻliq kiradi — natija TIK dan farq qilishi mumkin.'))));
    if (isTia) {
      const T = tia(e, f);
      body.append(h('div', { class: 'col', id: 'tiaRes', 'data-complete': String(T.complete) },
        h('div', { class: 'row', style: 'gap:6px;align-items:center' }, h('b', { style: 'font-size:12.5px' }, tr('Xarajat')),
          e.complete ? h('span', { class: 'chip na', id: 'costFlag' }, tr('taxminiy'))
            : h('span', { class: 'chip warn', id: 'costFlag', title: tf('${n} band narxi topilmagan — summaga kirmagan.', { n: e.unpriced }) }, tr('toʻliq emas')),
          e.stale.n ? h('span', { class: 'chip warn', id: 'costStale', title: tf('${n} band narxi 6 oydan eski (eng eskisi ${d}) — smetaning ${p} %. Narxni yangilang yoki oʻzingiznikini kiriting.', { n: e.stale.n, d: monthYear(e.stale.oldest), p: fmt(e.stale.share * 100, 0) }) }, tf('${n} narx eskirgan', { n: e.stale.n })) : ''),
        h('div', { class: 'group' }, ...T.lines.map(l => h('div', { class: 'li', id: `tia-${l.k}`, 'data-share': String(Math.round(l.share * 1000) / 10) },
          h('span', { class: 'k' }, tr(l.n), l.un ? h('span', { class: 't-small', style: 'display:block;opacity:.75' }, tf('${n} band narxsiz', { n: l.un })) : ''),
          h('b', { class: 'num', style: 'white-space:nowrap' }, l.sum.hi > 0 ? `${one(l.sum.mid, 'uzs')} · ${fmt(l.share * 100, l.share < 0.1 ? 1 : 0)} %` : '—')))),
        h('div', { class: 'group' },
          row('tiaX', tr('Jami xarajat (investor)'), rng(T.X, 'uzs')), xr ? row('tiaXusd', tr('Soʻmda'), uzs(T.X, 'uzs')) : row('tiaXusd', tr('Dollarda'), rng({ lo: T.X.lo / e.rate, mid: T.X.mid / e.rate, hi: T.X.hi / e.rate }, 'usd')),
          e.perM2 ? row('costM2', tr('1 m² yalpi maydonga'), rng(e.perM2, 'uzs')) : '',
          T.budgetSum.hi > 0 ? row('tiaBud', tr('Byudjet hisobidan (majburiyatlar)'), rng(T.budgetSum, 'uzs')) : '')));
      if (obIn) body.append(obodMini(obIn));
    } else body.append(
      h('div', { class: 'col', id: 'costRes', 'data-complete': String(e.complete) },
        h('div', { class: 'row', style: 'gap:6px;align-items:center' }, h('b', { style: 'font-size:12.5px' }, tr('Jami')),
          e.complete ? h('span', { class: 'chip na', id: 'costFlag' }, tr('taxminiy'))
            : h('span', { class: 'chip warn', id: 'costFlag', title: tf('${n} band narxi topilmagan — summaga kirmagan.', { n: e.unpriced }) }, tr('toʻliq emas')),
          // 06.12 (B7): 6 oydan eski narxlar
          e.stale.n ? h('span', { class: 'chip warn', id: 'costStale', title: tf('${n} band narxi 6 oydan eski (eng eskisi ${d}) — smetaning ${p} %. Narxni yangilang yoki oʻzingiznikini kiriting.', { n: e.stale.n, d: monthYear(e.stale.oldest), p: fmt(e.stale.share * 100, 0) }) }, tf('${n} narx eskirgan', { n: e.stale.n })) : ''),
        h('div', { class: 'group' },
          row('costTot', tr('Jami'), rng(e.total, 'uzs')), row('costMid', tr('Oʻrtacha'), one(e.total.mid, 'uzs')), xr ? row('costUsd', tr('Soʻmda'), uzs(e.total, 'uzs')) : row('costUsd', tr('Dollarda'), rng(e.usd, 'usd')),
          e.perM2 ? row('costM2', tr('1 m² yalpi maydonga'), rng(e.perM2, 'uzs')) : '',
          e.budget.hi > 0 ? row('costInv', tr('Investor ulushi'), rng(e.investor, 'uzs')) : '', e.budget.hi > 0 ? row('costBud', tr('Byudjet ulushi'), rng(e.budget, 'uzs')) : ''),
        ...secList(cu, e, obIn ? obodBlock(obIn) : null)));
    body.append(
      ...(isTia ? [this.feasBlock(f, cs, mut, rng, one, row, num, xr, e.intl?.taxSrc), this.swotBlock(mut)]
        : [this.feasBlock(f, cs, mut, rng, one, row, num, xr, e.intl?.taxSrc), this.flowBlock(cashflow(e, f, stageGfa(doc), cs.feas?.flow ?? {}), cs, mut, rng, row, num), this.sensBlock(sensitivity(e, f, stageGfa(doc), cs.feas?.flow ?? {}), rng, row), this.swotBlock(mut)]),
      h('div', { class: 'field', id: 'costCls' }, h('label', {}, tr('Uy-joy sinfi')),
        h('div', { class: 'seg sm seg-flex', role: 'group', 'aria-label': tr('Uy-joy sinfi') }, ...HOUSING_CLASS.map(k => h('button', { 'aria-pressed': e.cls === k, 'data-cls': k, onclick: () => mut(c => { if (k === 'komfort') delete c.cls; else c.cls = k; }) }, tr(CLASS0[k].n)))),
        h('span', { class: 't-small', id: 'costClsNote' }, [e.sale ? `${tr('Sotuv narxi, yangi uy, 1 m²')}: ${rng(e.sale, 'uzs')}` : '', e.cls !== 'komfort' ? tr('Qurilish narxi komfort narxidan sinf nisbati bilan hisoblangan (P); oʻz narxingizni kiritsangiz, u ustun.') : ''].filter(Boolean).join(' · ')),
        // 04.12 (sinov 41-band): sotuv narxi manbasi — Toshkent shahri bozori; uchastka shahardan tashqarida boʻlsa ogohlantirish
        !xr && !/^1726/.test(this.distLive()) && e.sale && !(cs.place ?? autoPlace(doc.origin)) ? h('div', { class: 'note warn', id: 'costSaleWarn' }, tr('Sotuv narxi — Toshkent shahri bozori (CMWP). Uchastka shahardan tashqarida: hudud narxini «Narx, yer toʻlovi va foizlar» boʻlimida kiriting.')) : ''),
      h('div', { class: 'field' }, h('label', {}, tr('Dollar kursi, soʻm')),
        h('input', { type: 'number', class: 'input', id: 'costRate', min: '1', step: 'any', value: String(e.rate), 'aria-label': tr('Dollar kursi, soʻm'),
          onchange: (ev: Event) => { const v = num(ev); mut(c => { if (v > 0 && v !== RATE0.v) { c.rate = v; c.rateAt = today; } else { delete c.rate; delete c.rateAt; } }); } }),
        cs.rate ? '' : h('span', { class: 't-small', id: 'costRateSrc' }, `${tr('Markaziy bank kursi')}, ${RATE0.at.split('-').reverse().join('.')}`)),
      h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 't-small grow' }, tr('Hudud koeffitsiyenti')),
        stepper({ id: 'costRegion', label: tr('Hudud koeffitsiyenti'), min: 0.5, max: 1.5, step: 0.05, value: e.region, onchange: v => mut(c => { const r = Math.round(v * 100) / 100; if (r === 1) delete c.region; else c.region = r; }) })),
      h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 't-small grow' }, tr('Svay poydevor')),
        sw({ id: 'costPiles', label: tr('Svay poydevor'), on: !!cs.piles, onchange: v => mut(c => { if (v) c.piles = true; else delete c.piles; }) })),
      isTia ? '' : book,
      h('details', { class: 'how', id: 'costHow' }, h('summary', {}, svgIcon(IC.info), tr('Usul va cheklovlar')), h('div', { class: 'col' },
        h('span', {}, tr('Smeta konsepsiya bosqichi uchun: loyihadan olingan hajm birlik narxiga koʻpaytiriladi. Narxlar ochiq manbalardan (eʼlonlar va davlat dasturlari) olingan, har bandda manba koʻrsatilgan. Past va yuqori chegara — manbalardagi eng kam va eng koʻp narx.')),
        h('span', {}, tr('Cheklovlar: bu ekspertizaga topshiriladigan smeta emas. Narxi topilmagan band summaga kirmaydi. Yer narxi hisobga olinmagan; koʻchirish — dastlabki baho, baholovchi xulosasi emas. Aniqroq natija uchun quruvchi narxlarini kiriting.')))));
  }

  /** 04.12 (4b): «Tushum va foyda» — natija va kiritish (narx, yer toʻlovi, sotuv foizi, soliq, maqsad marja) */
  private feasOpen = false;
  /** 11.12: «Yerga koʻpi bilan» ostidagi izoh — necha % foyda bilan, 1 m² uchastkaga va (Toshkentda) auksion oʻrtachasidan necha baravar */
  private maxLandNote(f: Feas, xr = 0): string {
    const m = f.maxLand!.mid, ha = f.landBook?.m2 ? f.landBook.m2 / 1e4 : this.siteHa(), p: string[] = [];
    p.push(tf('${p} % foyda bilan', { p: fmt(f.target ?? TARGET0, 0) }) + (f.targetSample ? ` (${tr('namuna')})` : ''));
    if (m <= 0) { p.push(tr('yerga pul qolmaydi')); return p.join(' · '); }
    if (ha > 0 && !xr) p.push(`${fmt(m / (ha * 1e4) / 1e6, 1)} ${tr('mln soʻm')}/m²`);
    if (f.landSample && f.land) { const k = m / f.land; p.push(k >= 1 ? tf('auksion narxidan ${k} baravar koʻp', { k: fmt(k, 1) }) : tr('auksion narxidan past — yer qimmatga tushadi')); }
    return p.join(' · ');
  }
  private feasBlock(f: Feas | null, cs: CostSet, mut: (fn: (c: CostSet) => void) => void, rng: (t: Tri, c: 'uzs' | 'usd') => string, one: (v: number, c: 'uzs' | 'usd') => string,
    row: (id: string, k: string, v: string) => HTMLElement, num: (ev: Event) => number, xr = 0, taxSrc?: string): HTMLElement | string {
    if (!f) return '';
    const fs: FeasSet = cs.feas ?? {}, pc = (v: number | null) => (v == null ? '—' : `${fmt(v * 100, 1)} %`);
    // 09.12 (X2): xorijda pul kiritish — dollarda (saqlanishi soʻmda, loyiha kursi bilan); xr = 0 — Oʻzbekiston
    const MONEY = new Set<keyof FeasSet>(['saleRes', 'saleCom', 'salePark', 'land']), cu = xr ? '$' : tr('soʻm');
    const m2r = (p: Tri) => (xr ? `${fmt(p.lo / xr, 0)}–${fmt(p.hi / xr, 0)} $/m²` : `${fmt(p.lo / 1e6, 1)}–${fmt(p.hi / 1e6, 1)} ${tr('mln soʻm')}`);
    const setF = (k: keyof FeasSet, v0: number) => mut(c => { const x: FeasSet = { ...(c.feas ?? {}) }, v = xr && MONEY.has(k) ? v0 * xr : v0; if (Number.isFinite(v) && v >= 0) (x as Record<string, unknown>)[k] = v; else delete x[k]; if (Object.keys(x).length) c.feas = x; else delete c.feas; });
    const inp = (k: keyof FeasSet, label: string, ph: string, unit: string) => h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 't-small grow' }, label),
      h('input', { type: 'number', class: 'input', id: `feas-${k}`, min: '0', step: 'any', style: 'width:118px;flex:none', placeholder: ph, 'aria-label': `${label}, ${unit}`, value: fs[k] == null ? '' : String(xr && MONEY.has(k) ? Math.round((fs[k] as number) / xr * 100) / 100 : fs[k]), onchange: (ev: Event) => setF(k, num(ev)) }));
    const res = f.rev.find(r => r.k === 'res'), com = f.rev.find(r => r.k === 'com');
    const more = h('details', { class: 'how', id: 'feasIn' }, h('summary', {}, svgIcon(IC.info), tr('Narx, yer toʻlovi va foizlar')), h('div', { class: 'col', style: 'gap:6px' },
      inp('saleRes', tr(xr ? 'Turar joy narxi, $/m²' : 'Turar joy narxi, soʻm/m²'), res?.p && !fs.saleRes ? fmt(res.p.mid / (xr || 1), 0) : cu, cu),
      // 07.12: sotuv narxi joyi — loyiha tumanidan (avto) yoki qoʻlda; Yangi Toshkent (2026, alohida shahar) — stat.uz kodi hali yoʻq
      xr ? '' : h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 't-small grow' }, tr('Sotuv narxi joyi')),
        dropdown({ id: 'feasPlace', 'aria-label': tr('Sotuv narxi joyi'), onchange: v => mut(c => { if (v) c.place = v; else delete c.place; }) },
          [{ value: '', label: tr('Avto — loyiha tumanidan'), selected: !cs.place },
            ...PLACES.map(p => ({ value: p.code, label: p.n, selected: cs.place === p.code, group: p.code === YT_CODE ? tr('Yangi shahar') : p.code.startsWith('1726') ? tr('Toshkent shahri') : tr('Viloyat shaharlari'), sub: `${fmt(p.d, p.d % 1 ? 1 : 0)}${p.hi ? `–${fmt(p.hi, 1)}` : ''} ${tr('mln soʻm')}` }))])),
      fs.saleRes ? '' : h('span', { class: 't-small', id: 'feasSalePlace', title: res?.src ?? '' }, res?.p ? `${tr('Bozor narxi')}: ${f.salePlace ? f.salePlace : tr('Toshkent shahri (tuman tanlanmagan)')} · ${m2r(res.p)} · ${res.t}` : tr('Bu hudud uchun sotuv narxi topilmadi — oʻz narxingizni kiriting')),
      com || fs.saleCom != null ? inp('saleCom', tr(xr ? 'Tijorat narxi, $/m²' : 'Tijorat narxi, soʻm/m²'), com?.p && !fs.saleCom ? fmt(com.p.mid / (xr || 1), 0) : tr('narx yoʻq'), cu) : '',
      // 07.12 (S4, #909 davomi): tijorat narxi qayerdan — turar joy qatori kabi joy, oraliq va belgi; manba matni — ustida (title)
      com && !fs.saleCom ? h('span', { class: 't-small', id: 'feasComPlace', title: com.src ?? '' }, com.p ? `${tr('Bozor narxi')}: ${f.salePlace ? f.salePlace : tr('Toshkent shahri (tuman tanlanmagan)')} · ${m2r(com.p)} · ${com.t}` : tr('Bu hudud uchun tijorat narxi topilmadi — oʻz narxingizni kiriting')) : '',
      f.park.n > 0 || fs.salePark != null ? inp('salePark', tr(xr ? 'Turargoh joyi narxi, $' : 'Turargoh joyi narxi, soʻm'), cu, cu) : '',
      f.park.n > 0 || fs.parkSold != null ? inp('parkSold', tr('Turargoh: sotiladigan ulush, %'), `${PARK_SOLD0.v} (${tr('namuna')})`, '%') : '',
      inp('land', tr(xr ? 'Yer toʻlovi, $' : 'Yer toʻlovi, soʻm'), f.landSample && f.land != null ? `≈ ${fmt(f.land / 1e9, 1)} ${tr('mlrd soʻm')}` : '—', cu),
      // 08.12 (B3): yer toʻlovi sukuti — Toshkent shahri auksionlari oʻrtachasi × uchastka (P); manba — ustida
      f.landSample && f.landBook ? h('span', { class: 't-small', id: 'feasLandSrc', title: f.landBook.src }, `${tr('Bozor narxi')}: ${tr('Toshkent auksionlari')} · ${fmt(f.landBook.loM2 / 1e6, 1)}–${fmt(f.landBook.perM2 / 1e6, 1)} ${tr('mln soʻm')}/m² × ${fmt(f.landBook.m2 / 1e4, 2)} ${tr('ga')} · P`) : '',
      inp('salesPct', tr('Sotuv va reklama, tushumdan %'), `${SALES_PCT0.v} (${tr('namuna')})`, '%'),
      inp('tax', tr('Foyda soligʻi, %'), String(f.tax), '%'),
      // 09.12 (X2): xorijda soliq sukuti — OECD jadvali (manba — ustida)
      xr && taxSrc && fs.tax == null ? h('span', { class: 't-small', id: 'feasTaxSrc', title: taxSrc }, `${tr('Foyda soligʻi')}: ${fmt(f.tax, f.tax % 1 ? 2 : 0)} % · ${/OECD jadvalida yoʻq/.test(taxSrc) ? tr('OECD jadvalida yoʻq — Oʻzbekiston stavkasi') : 'OECD, M'}`) : '',
      inp('target', tr('Maqsad marja (foyda ÷ tushum), %'), `${TARGET0} (${tr('namuna')})`, '%'),
      h('span', { class: 't-small' }, tr('Yer toʻlovi kiritilmasa — Toshkent shahrida auksionlar oʻrtachasi (P), boshqa joyda natija yersiz foyda boʻyicha; 0 — toʻlov yoʻq. Sotuv foizi — namuna (P, tijorat taklifi); oʻz foizingizni kiriting, 0 — yoʻq. Maqsad marja — sukutda boʻsh.')),
      f.park.n > 0 ? h('span', { class: 't-small', id: 'feasParkNote' }, tr('Turargoh: sukutda joylarning yarmi sotiladi deb olinadi (namuna, P) — Toshkentda yer osti joylar toʻliq sotilmaydi; oʻz ulushingizni kiriting, 0 — sotilmaydi.')) : '')) as HTMLDetailsElement;
    more.open = this.feasOpen; more.addEventListener('toggle', () => { this.feasOpen = more.open; });
    return h('div', { class: 'col', id: 'feasRes', 'data-complete': String(f.complete), style: 'gap:6px' },
      h('div', { class: 'row', style: 'gap:6px;align-items:center' }, h('b', { style: 'font-size:12.5px' }, tr('Tushum va foyda')),
        h('span', { class: `chip ${f.complete ? 'na' : 'warn'}`, id: 'feasFlag' }, tr(f.complete ? 'taxminiy' : 'toʻliq emas')),
        (() => { const T = withStages(f.trust, stagePlan(this.store.doc).auto); return h('span', { class: `chip ${T.level === 'past' ? 'warn' : 'na'}`, id: 'feasTrust', 'data-level': T.level, title: T.items.map(x => `${x.ok ? '✓' : '○'} ${trustText(x, tr)}`).join('\n') }, `${tr(T.level === 'past' ? 'Ishonch: past' : T.level === 'yuqori' ? 'Ishonch: yuqori' : 'Ishonch: oʻrta')} · ${T.ok}/${T.items.length}`); })(),
        f.park.warn ? h('span', { class: 'chip warn', id: 'feasParkWarn', title: tr('Turargoh tushumi butun tushumning 15 % idan koʻp — natija joylar sotilishiga bogʻliq') }, `${tr('turargoh')} ${fmt((f.park.share ?? 0) * 100, 0)} %`) : ''),
      h('div', { class: 'group' },
        row('feasT', tr('Tushum'), rng(f.T, 'uzs')), row('feasX', tr('Xarajat'), rng(f.X, 'uzs')),
        f.vat?.on ? row('feasVat', tr('QQS (sotuvdan)'), rng(f.vat.sum, 'uzs')) : '', row('feasF0', tr('Yersiz foyda'), rng(f.F0, 'uzs')),
        f.F && f.land ? row('feasF', tr('Foyda (yerdan keyin)'), rng(f.F, 'uzs')) : '',   // 11.12: yer toʻlovi 0 — hisobga olinmagan, yersiz foyda bilan bir xil
        row('feasM', tr('Foyda ÷ tushum'), pc(f.mRev)), row('feasMc', tr('Foyda ÷ xarajat'), pc(f.mCost)),
        f.breakEven ? row('feasBe', `${tr('Zararsizlik narxi')}, ${cu}/m²`, one(f.breakEven.mid, 'uzs')) : '',
        f.maxLand ? row('feasMaxL', tr('Yerga koʻpi bilan'), rng(f.maxLand, 'uzs')) : ''),
      // 11.12 (egasi: «sukut qolsin + rezidual»): yerga koʻpi bilan — doim; marja, 1 m² uchastka va auksion oʻrtachasi bilan solishtirish
      f.maxLand ? h('span', { class: 't-small', id: 'feasMaxLNote' }, this.maxLandNote(f, xr)) : '',
      // 11.12 (egasi): sotuvdagi QQS — sukutda hisobga olinadi; oʻchirilsa QQS siz savdo
      f.vat ? h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 't-small grow' }, tr('Sotuvdagi QQS ni hisobga olish')),
        sw({ id: 'feasVatOn', label: tr('Sotuvdagi QQS ni hisobga olish'), on: f.vat.on, onchange: v => mut(c => { const x: FeasSet = { ...(c.feas ?? {}) }; if (v) delete x.vatSale; else x.vatSale = false; if (Object.keys(x).length) c.feas = x; else delete c.feas; }) })) : '',
      f.vat ? h('span', { class: 't-small', id: 'feasVatNote', title: tr('Soliq kodeksi, 243-modda: kvartira sotuvi QQS dan ozod emas. Davlat yeri va aholiga koʻchirish kompensatsiyasi QQS siz — xarajat QQS iga kirmaydi.') },
        f.vat.on ? `${fmt(f.vat.rate, 0)} % · ${tr('tushum QQS i')} ${one(f.vat.out, 'uzs')} − ${tr('xarajat QQS i')} ${one(f.vat.inp, 'uzs')} · ${tr('Soliq kodeksi, 243-modda')}` : tr('QQS hisobga olinmagan — foyda oshib koʻrinadi')) : '',
      more);
  }

  /** 04.12 (4c): navbatlar boʻyicha yillik pul oqimi — eng katta mablagʻ ehtiyoji, qoplash yili, moliyalash */
  private flowOpen = false;
  private flowBlock(fl: Flow, cs: CostSet, mut: (fn: (c: CostSet) => void) => void, rng: (t: Tri, c: 'uzs' | 'usd') => string, row: (id: string, k: string, v: string) => HTMLElement, num: (ev: Event) => number): HTMLElement {
    const S: FlowSet = cs.feas?.flow ?? {}, one = (v: number) => rng({ lo: v, mid: v, hi: v }, 'uzs');
    const setS = (k: keyof FlowSet, v: number | boolean | null) => mut(c => { const fe: FeasSet = { ...(c.feas ?? {}) }, x: FlowSet = { ...(fe.flow ?? {}) };
      if (typeof v === 'boolean') { if (v) x.escrow = true; else delete x.escrow; } else if (v != null && Number.isFinite(v) && v >= 0) (x as Record<string, number>)[k] = v; else delete x[k];
      if (Object.keys(x).length) fe.flow = x; else delete fe.flow; if (Object.keys(fe).length) c.feas = fe; else delete c.feas; });
    const inp = (k: 'build' | 'step' | 'sell' | 'debt' | 'rate', label: string, ph: string) => h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 't-small grow' }, label),
      h('input', { type: 'number', class: 'input', id: `flow-${k}`, min: '0', step: 'any', style: 'width:84px;flex:none', placeholder: ph, 'aria-label': label, value: S[k] == null ? '' : String(S[k]), onchange: (ev: Event) => { const v = num(ev); setS(k, Number.isFinite(v) ? v : null); } }));
    const more = h('details', { class: 'how', id: 'flowIn' }, h('summary', {}, svgIcon(IC.info), tr('Muddatlar va moliyalash')), h('div', { class: 'col', style: 'gap:6px' },
      inp('build', tr('Navbat qurilish muddati, yil'), String(fl.build)), fl.stages.length > 1 ? inp('step', tr('Navbatlar oraligʻi, yil'), String(fl.step)) : '',
      inp('sell', tr('Sotuv muddati (qurilish boshidan), yil'), String(fl.sell)),
      h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 't-small grow' }, tr('Eskrou: tushum topshirish yilida')), sw({ id: 'flowEscrow', label: tr('Eskrou: tushum topshirish yilida'), on: fl.escrow, onchange: v => setS('escrow', v) })),
      inp('debt', tr('Qarz ulushi, %'), '0'), inp('rate', tr('Kredit stavkasi, % yillik'), '—'),
      h('span', { class: 't-small' }, tr('Oqim oʻrta qiymatlar boʻyicha, soliqdan oldin. Navbat ulushi — binolar yalpi maydonidan; hudud xarajatlari va yer — 1-navbat boshida. Kredit stavkasi sukutda boʻsh — bankingiz stavkasini kiriting.')))) as HTMLDetailsElement;
    more.open = this.flowOpen; more.addEventListener('toggle', () => { this.flowOpen = more.open; });
    return h('div', { class: 'col', id: 'flowRes', style: 'gap:6px' },
      h('b', { style: 'font-size:12.5px' }, tr('Yillik pul oqimi')),
      h('div', { class: 'group' },
        row('flowPeak', tr('Eng katta mablagʻ ehtiyoji'), fl.peak > 0 ? `${one(fl.peak)} · ${fl.peakYear}-${tr('yil')}` : '—'),
        row('flowPay', tr('Qoplash yili'), fl.payback == null ? tr('muddat ichida qoplanmaydi') : `${fl.payback}-${tr('yil')}`),
        row('flowInt', tr('Moliyalash (kredit foizi)'), fl.rateMissing ? tr('stavka kiritilmagan') : fl.debt > 0 ? one(fl.interest) : tr('qarz ulushi 0')),
        row('flowProfit', tr('Moliyalashdan keyingi foyda'), one(fl.profit))),
      more);
  }

  /** 04.12 (4d): sezgirlik — omillar va chegaralar (toʻliq jadval — «Sezgirlik tahlili» varagʻida) */
  private sensBlock(S: Sens, rng: (t: Tri, c: 'uzs' | 'usd') => string, row: (id: string, k: string, v: string) => HTMLElement): HTMLElement {
    const one = (v: number) => rng({ lo: v, mid: v, hi: v }, 'uzs'), pct = (v: number | null, sg: string) => (v == null ? '—' : v <= 0 ? tr('asosda ham zarar') : `${sg}${fmt(v, 1)} %`);
    return h('div', { class: 'col', id: 'sensRes', style: 'gap:6px' }, h('b', { style: 'font-size:12.5px' }, tr('Sezgirlik')),
      h('div', { class: 'group' },
        ...S.bars.map(b => row(`sens-${b.k}`, `${tr(b.n)}: ${tr(b.lo.d)} / ${tr(b.hi.d)}`, `${one(b.lo.v)} / ${one(b.hi.v)}`)),
        row('sensPB', tr('Foyda nolga tushadigan narx pasayishi'), pct(S.priceBreak, '−')),
        row('sensCB', tr('Foyda nolga tushadigan qurilish qimmatlashishi'), pct(S.costBreak, '+'))));
  }

  /* ===== 1-qadam: atrof hududi — toʻrtburchak / doira (09.12, egasi) ===== */
  /** Shakl sahnada faqat 1-qadamning «Joy» boʻlimi ochiq va atrof yuklanmagan (yoki oʻzgartirish rejimi) paytda */
  private syncCArea(): void {
    if (!this.carea) return;
    const cs = this.store.doc.context, P = this.el.panel, joy = P.querySelector('#secJoyBody') as HTMLElement | null;
    const on = this.step.id === 'uchastka' && !this.sframe && !this.tool && !P.classList.contains('shut') && P.dataset.mode === 'step'
      && !!P.querySelector('#caBox') && (!joy || !joy.hidden) && (!cs.loaded || this.careaEdit);
    if (on && !this.carea.state) this.initCArea();
    this.carea.show(on);
  }
  private initCArea(): void {
    const doc = this.store.doc, cs = doc.context, s = cs.area ? caFromRing(cs.area) : null;
    if (s) { this.carea.set(s, true); return; }
    const c = cs.loaded ? (cs.area ? areaFrame(cs.area).center : doc.origin) : frame(doc.origin).toGeo(this.scene.viewExtent().c);
    this.carea.set({ shape: 'rect', c, hw: cs.radius, hh: cs.radius, r: cs.radius }, cs.loaded);
  }
  /** sukut shakli (tegilmagan) ekran markaziga ergashadi — «Atrofni yuklash» ham shu yerda yuklaydi */
  private careaFollow(): void {
    if (!this.carea?.visible || this.carea.touched || this.store.doc.context.loaded) return;
    this.carea.follow(frame(this.store.doc.origin).toGeo(this.scene.viewExtent().c));
  }
  /** sudrash paytida panel raqamlari (butun panel qayta chizilmaydi) */
  private careaLive(): void {
    const s = this.carea.state, P = this.el.panel; if (!s) return;
    const set = (id: string, t: string) => { const e = P.querySelector(`#${id}`); if (e) e.textContent = t; };
    const ha = caHa(s), n = caPrice(s);
    set('caSize', caSize(s)); set('caHa', `${fmt(ha, ha < 100 ? 1 : 0)} ga`); set('caPrice', caPriceText(n));
    const pe = P.querySelector('#caPrice') as HTMLElement | null; if (pe) pe.dataset.paid = n ? '1' : '0';
  }
  private loadCArea(): void {
    const s = this.carea.state, doc = this.store.doc; if (!s) return;
    const wasEdit = this.careaEdit; this.careaEdit = false;
    if (!this.carea.touched && !wasEdit) {
      // shakl tegilmagan: avvalgidek — ekran markazida, kvadrat (radius) boʻyicha
      this.run(() => {
        const c = this.scene.viewExtent().c;
        if (!doc.site && !doc.buildings.length && Math.hypot(c[0], c[1]) > 60) { this.framedCtx = false; this.store.dispatch({ type: 'moveProject', origin: frame(doc.origin).toGeo(c), carry: false }); this.syncSeismic(); }
        this.store.dispatch({ type: 'setContext', patch: { loaded: true } });
      });
    } else {
      // 09.12: 400 ga dan katta hudud — narx tasdigʻi va tanga (account/pay.ts useCtxArea); bekor qilinsa — shakl joyida qoladi
      const n = caPrice(s), ring = caRing(s);
      if (n > 0) {
        const ref = `${s.shape}:${s.c[0].toFixed(5)},${s.c[1].toFixed(5)}:${Math.round(s.hw / 10)}x${Math.round(s.hh / 10)}x${Math.round(s.r / 10)}`;
        this.careaEdit = wasEdit;
        void useCtxArea(caHa(s), n, caSize(s), ref).then(ok => { if (!ok) return; this.careaEdit = false; this.applyArea(ring); this.carea.set(null); this.carea.show(false); this.renderPanel(); });
        return;
      }
      this.applyArea(ring);
    }
    this.carea.set(null); this.carea.show(false); this.renderPanel();
  }
  /** Shakl, oʻlcham, maydon va narx; tez oʻlchamlar */
  private ctxAreaBlock(): HTMLElement {
    if (!this.carea.state) this.initCArea();
    const s = this.carea.state!, ha = caHa(s), n = caPrice(s);
    const km = (m: number) => fmt(m / 1000, m % 1000 ? 1 : 0);
    return h('div', { class: 'col', id: 'caBox', style: 'gap:6px' },
      h('div', { class: 'glabel' }, h('span', {}, tr('Atrof hududi'))),
      h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Hudud shakli') }, ...(['rect', 'circle'] as CAShape[]).map(k => h('button', { 'aria-pressed': s.shape === k, 'data-cashape': k,
        title: tr('Xaritada sichqoncha bilan torting — yangi hudud chiziladi.'), onclick: () => { this.carea.setShape(k); this.renderPanel(); } }, tr(k === 'rect' ? 'Toʻrtburchak' : 'Doira')))),
      h('span', { class: 't-small', id: 'caHint' }, this.carea.drawing ? tr('Xaritada sichqoncha bilan torting — yangi hudud chiziladi.') : tr('Xaritada torting yoki burchak, chet tutqichini surib kengaytiring — narx darhol yangilanadi.')),
      h('div', { class: 'group' },
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr(s.shape === 'rect' ? 'Toʻrtburchak' : 'Doira'), h('span', { class: 'sub', id: 'caSize' }, caSize(s))), h('span', { class: 'v mono', id: 'caHa', style: 'white-space:nowrap' }, `${fmt(ha, ha < 100 ? 1 : 0)} ga`)),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Narx'), h('span', { class: 'sub' }, tf('${a} ga gacha bepul, keyin har ${b} ga uchun +1 tanga', { a: fmt(CTX_FREE_HA), b: fmt(CTX_STEP_HA) }))),
          h('b', { class: 'v', id: 'caPrice', 'data-paid': n ? '1' : '0', style: 'white-space:nowrap' }, caPriceText(n)))),
      h('div', { class: 'row', style: 'gap:4px;flex-wrap:wrap;align-items:center' }, h('span', { class: 't-small' }, tr('Tez:')),
        ...[500, 1000, 2000].map(m => h('button', { class: 'btn btn-sm', 'data-caq': String(m), onclick: () => { this.carea.quick(m, s.c); this.renderPanel(); } }, s.shape === 'rect' ? `${km(2 * m)} × ${km(2 * m)} km` : `r ${km(m)} km`))),
      n ? h('div', { class: 'note', id: 'caPaidNote' }, h('span', { class: 'chip', style: 'margin-right:6px' }, caPriceText(n)), tr('Yuklashda narx tasdiqlanadi; shu hududni qayta yuklash — bepul.')) : '');
  }
  /** Atrof yuklangan: joriy hudud qatori va «Hududni oʻzgartirish» */
  private ctxAreaRow(): HTMLElement {
    const cs = this.store.doc.context, s = cs.area ? caFromRing(cs.area) : null;
    const ha = cs.area ? ringAreaM2(cs.area) / 1e4 : (2 * cs.radius) ** 2 / 1e4;
    const what = s ? caSize(s) : cs.area ? tr('chegara boʻyicha') : `${fmt(2 * cs.radius / 1000, 1)} × ${fmt(2 * cs.radius / 1000, 1)} km`;
    return h('div', { class: 'group' }, h('div', { class: 'li', id: 'caRow' }, h('span', { class: 'k' }, tr('Atrof hududi'), h('span', { class: 'sub' }, `${what} · ${fmt(ha, ha < 100 ? 1 : 0)} ga`)),
      h('button', { class: 'btn btn-sm', id: 'caEdit', onclick: () => { this.careaEdit = true; this.carea.set(null); this.renderPanel(); } }, tr('Hududni oʻzgartirish'))));
  }

  /** 20.12 (egasi): «Joy» tartibi — qidiruv → topilgan hudud → meʼyor. Oxirgi tanlangan joy: nomi, oʻrni va oʻsha paytdagi loyiha markazi (saqlanmaydi; markaz keyin koʻchsa — eskiradi) */
  private joy: { id: string; name: string; at: LngLat; o: LngLat } | null = null;
  /** Joy tanlangan: qidiruv yoki xaritadan, yoki atrof / uchastka bor. Yangi loyihadagi sukut markaz hisobga olinmaydi */
  private joyBor(): boolean {
    const d = this.store.doc;
    return this.joy?.id === d.id || d.context.loaded || !!d.site || Math.hypot(d.origin[0] - DEFAULT_ORIGIN[0], d.origin[1] - DEFAULT_ORIGIN[1]) > 1e-6;
  }
  private joyHudud(): HTMLElement {
    const o = this.store.doc.origin, cn = placeLabel(placeOf(o[0], o[1]), getLang()).split(' · ')[0] || '—', J = this.joy, yangi = J && J.id === this.store.doc.id && Math.hypot(J.o[0] - o[0], J.o[1] - o[1]) < 1e-6 ? J : null, at = yangi?.at ?? o;
    const nm = yangi?.name || `${at[1].toFixed(5)}, ${at[0].toFixed(5)}`;
    return h('div', { class: 'group', id: 'joyHudud' }, h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Hudud'), h('span', { class: 'sub' }, nm)), h('span', { class: 'v' }, cn)));
  }
  /** Meʼyor joydan oʻzi tanlanadi; kerak boʻlsa shu yerda almashtiriladi (batafsili — «Meʼyorlar toʻplami» boʻlimida) */
  private joyNorma(): HTMLElement {
    const doc = this.store.doc, auto = placeOf(doc.origin[0], doc.origin[1]).norms, cur = this.normSet();
    const pick = (v: NormSet) => this.run(() => { this.store.dispatch({ type: 'setSettings', patch: { normSet: v === auto ? undefined : v, normV: 1 } }); this.syncSeismic(); });
    const T: [NormSet, string][] = [['UZ', 'ShNQ'], ['UA', tr('Ukraina · DBN').split(' · ')[1] ?? 'DBN'], ['intl', tr('Xalqaro')]];
    return h('div', { class: 'col', id: 'joyNorma', style: 'gap:6px' },
      h('div', { class: 'glabel' }, h('span', {}, tr('Meʼyor'))),
      h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Meʼyor'), style: 'grid-auto-columns:auto' }, ...T.map(([v, t]) => h('button', { type: 'button', 'data-jn': v, 'aria-pressed': v === cur, onclick: () => pick(v) }, t))),
      h('span', { class: 't-small' }, uaOffer(doc) ? tr('Bu loyiha DBN toʻplami chiqishidan oldin saqlangan — avvalgidek xalqaro andozada qoldi.') : cur === auto ? tf('Joy boʻyicha aniqlandi: ${c}', { c: placeLabel(placeOf(doc.origin[0], doc.origin[1]), getLang()).split(' · ')[0] || '—' }) : tr('taqqoslash uchun')));
  }

  /* ===== 1-qadam: Hudud (MR-Q1) ===== */
  private hududPanel(body: HTMLElement): void {
    // 27.10 (1+2 birlashdi): asosiy — qidiruv va «Atrofni yuklash»; markaz, radius, chegara, qatlamlar va oʻz maʼlumotlar — «Atrof sozlamalari» ichida
    const more = h('details', { class: 'how', id: 'ctxMore' }, h('summary', {}, svgIcon(IC.info), tr('Atrof sozlamalari: markaz, radius, qatlamlar')));
    const doc = this.store.doc, cs = doc.context, b = this.ctxView(this.ctxMgr.current), S = this.search;   // chegara boʻyicha — qirqilgan
    const q = h('input', { type: 'search', class: 'input', id: 'q', placeholder: tr('Davlat, shahar, manzil yoki 41.311, 69.279'), value: S.q, 'aria-label': tr('Manzil qidiruvi') }) as HTMLInputElement;
    q.addEventListener('keydown', e => { if (e.key === 'Enter') void this.doSearch(q.value); });
    body.append(h('div', { class: 'row' }, h('div', { class: 'field grow' }, h('label', {}, tr('Qidirish')), q),
      h('button', { class: 'btn btn-primary', id: 'qGo', style: 'align-self:end', disabled: S.busy, onclick: () => void this.doSearch(q.value) }, S.busy ? '…' : tr('Topish'))));
    if (S.err) body.append(h('div', { class: 'note bad' }, S.err));
    if (!cs.loaded && !S.pending && !S.res.length) body.append(h('div', { class: 'note' }, tr('Yoki xaritada joyni oʻng tugma bilan bosing → «Loyiha markazini shu yerga koʻchirish». Fon: «Xarita» tugmasida — maket yoki sunʼiy yoʻldosh.')));
    if (S.pending) {
      const p = S.pending;
      body.append(h('div', { class: 'note warn' }, tf('«${p.name}» ga oʻtilmoqda. Chizilgan uchastka va binolar bilan nima qilamiz?', { 'p.name': p.name })),
        h('div', { class: 'row' },
          h('button', { class: 'btn btn-primary btn-sm', id: 'mvCarry', onclick: () => this.goTo(p, true) }, tr('Ular ham koʻchsin')),
          h('button', { class: 'btn btn-sm', id: 'mvOnly', onclick: () => this.goTo(p, false) }, tr('Joyida qolsin')),
          h('button', { class: 'btn btn-ghost btn-sm', onclick: () => { this.search.pending = null; this.renderPanel(); } }, tr('Bekor qilish'))));
    } else if (S.res.length) {
      body.append(h('div', { class: 'group res', role: 'listbox', 'aria-label': tr('Qidiruv natijalari') }, ...S.res.map(p => h('button', { class: 'li it', role: 'option', onclick: () => this.pickPlace(p) }, h('span', { class: 'k' }, p.name, h('span', { class: 'sub' }, p.detail))))));
    }
    more.append(h('div', { class: 'group' }, h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Loyiha markazi'), h('span', { class: 'sub' }, tr('Xaritada oʻng tugma → «Markazni shu yerga koʻchirish»'))), h('span', { class: 'v mono', id: 'orig' }, `${doc.origin[1].toFixed(5)}, ${doc.origin[0].toFixed(5)}`))));
    // 09.12 (egasi): radius tugmalari oʻrniga — xaritada toʻrtburchak yoki doira, narx maydonga qarab (ui/ctxarea.ts)
    if (this.joyBor() && !S.pending) body.append(this.joyHudud());
    if (!cs.loaded || this.careaEdit) body.append(this.ctxAreaBlock());
    else body.append(this.ctxAreaRow());
    if (this.joyBor() && !S.pending) body.append(this.joyNorma());
    more.append(this.areaBlock());
    if (this.ctx.busy) body.append(h('div', { class: 'bar' }, h('i', { style: `width:${Math.round(this.ctx.frac * 100)}%;background:var(--svc)` })), h('span', { class: 't-small', id: 'ctxMsg' }, this.ctx.msg));
    else if (!cs.loaded) body.append(h('button', { class: 'btn btn-primary btn-block btn-lg', id: 'ctxLoad', onclick: () => this.loadCArea() }, tr('Atrofni yuklash (OSM, relyef, sunʼiy yoʻldosh)')),
      h('span', { class: 't-small' }, this.carea.touched ? tr('Atrof belgilangan hudud ichida yuklanadi.') : tr('Atrof ekran markazidagi joy atrofida yuklanadi — xaritani kerakli joyga suring.')));
    else if (this.careaEdit) body.append(h('div', { class: 'row' },
      h('button', { class: 'btn btn-primary btn-sm', id: 'caApply', onclick: () => this.loadCArea() }, tr('Hududni qayta yuklash')),
      h('button', { class: 'btn btn-ghost btn-sm', id: 'caCancel', onclick: () => { this.careaEdit = false; this.carea.set(null); this.renderPanel(); } }, tr('Bekor qilish'))));
    if (this.ctx.err) body.append(h('div', { class: 'note bad', id: 'ctxErr' }, this.ctx.err, ' ', h('button', { class: 'btn btn-sm', onclick: () => void this.ensureContext(true) }, tr('Qayta urinish'))));
    if (cs.loaded && b && !this.ctx.busy) {
      const s = summary(b.osm), est = b.osm.buildings.filter(x => x.hSrc === 'taxmin').length;
      body.append(h('div', { class: 'group' }, h('div', { class: 'li', id: 'ctxSt' }, h('span', { class: 'k' }, h('b', {}, `${fmt(s.buildings)} ${tr('bino')}`), ` · ${fmt(s.roadKm, 1)} ${tr('km yoʻl')}`,
        h('span', { class: 'sub' }, `${fmt(b.osm.water.length + b.osm.waterways.length)} ${tr('suv obyekti')} · ${fmt(b.osm.green.length)} ${tr('yashil hudud')} · OSM, ${new Date(b.fetched).toLocaleDateString('ru-RU')}.${est ? ' ' + tf('${fmt(est)} ta binoning balandligi OSM da yoʻq — dogʻ maydoni va turi boʻyicha taxmin qilingan (kichik uylar — 1–2 qavat).', { 'fmt(est)': fmt(est) }) : ''}`)))));
      // 32-band: Overture Maps — OSM da chizilmagan binolar va taxminiy balandliklar aniqlashtirilgan
      if (b.ovm && (b.ovm.added || b.ovm.heights)) body.append(h('div', { class: 'note', id: 'ctxOv' }, tf('Overture Maps: +${a} bino (OSM da yoʻq), ${h} ta binoning balandligi aniqlashtirildi. © OpenStreetMap contributors, Overture Maps Foundation (ODbL).', { a: fmt(b.ovm.added), h: fmt(b.ovm.heights) })));
      if (b.stale) body.append(h('div', { class: 'note warn', id: 'ctxStale' }, tf('OSM serveri hozir javob bermadi — keshdagi ${new Date(b.fetched).toLocaleDateString(\'ru-RU\')} nusxasi koʻrsatilmoqda. Keyinroq «OSM dan yangilash» ni bosing.', { "new Date(b.fetched).toLocaleDateString('ru-RU')": new Date(b.fetched).toLocaleDateString('ru-RU') })));
      if (b.missing.length) body.append(h('div', { class: 'note warn' }, tf('Yuklanmadi: ${b.missing.join(\', \')}. Qolgan qatlamlar ishlaydi.', { "b.missing.join(', ')": b.missing.join(', ') })));
      body.append(this.ctxLayerChips());   // 27.10: qatlamlar yana koʻrinadigan joyda (#277 da «Atrof sozlamalari» ichida yashirinib qolgandi)
      body.append(this.topoBlock());   // 08.12: toposyomka importi
      { const mu = STEPS.find(x => x.id === 'muhandis')!, np = this.store.doc.pads?.length ?? 0;   // 09.12 (egasi): maydonchalar — 10-qadamda (vertikal reja bilan bitta yer ishlari)
        if (this.ctxMgr.current?.terrain) body.append(h('div', { class: 'row', style: 'gap:6px;align-items:center' }, h('span', { class: 't-small grow', id: 'padLink' }, np ? tf('Relyef tahriri: ${n} maydoncha', { n: np }) : tr('Relyef tahriri (maydonchalar, terrasa)')),
          h('button', { class: 'btn btn-sm btn-ghost', id: 'padGo', onclick: () => this.go(mu) }, `${mu.n} · ${tr(mu.title)}`))); }
      more.append(
        h('div', { class: 'glabel' }, h('span', {}, tr('Yer qoplami'))),
        h('div', { class: 'seg sm', role: 'group' }, ...([['maket', 'Maket'], ['sputnik', 'Sunʼiy yoʻldosh']] as const).map(([k, t]) => h('button', { 'aria-pressed': this.effBase === k, 'data-base': k, disabled: k === 'sputnik' && !b.imagery, onclick: () => this.pickBase(k) }, tr(t)))),
        h('div', { class: 'row' },
          h('button', { class: 'btn btn-sm btn-ghost', onclick: () => this.run(() => this.store.dispatch({ type: 'setContext', patch: { loaded: false } })) }, tr('Yashirish'))));
      // yangilash — holat qatori ostida, koʻrinib turadi
      body.append(h('div', { class: 'row' }, h('button', { class: 'btn btn-sm', onclick: () => void this.ensureContext(true) }, tr('OSM dan yangilash'))));
    } else if (this.dwgEnabled || doc.topo) {
      // Koordinatasi nomaʼlum chizmani atrof yuklanishidan oldin ham joylashtirish mumkin.
      body.append(this.topoBlock());
    } else body.append(h('div', { id: 'topoWaiting', hidden: true }));
    { const U = doc.userLayers ?? [];
      more.append(h('div', { class: 'glabel' }, h('span', {}, tr('Oʻz maʼlumotlarim')), h('span', {}, U.length ? tf('${n} ta qatlam', { n: U.length }) : '')),
        h('button', { class: 'btn btn-sm', id: 'ulOpen', onclick: () => { const b = this.root.querySelector<HTMLElement>('#layPop'); if (this.pop?.dataset.for !== 'layPop') b?.click(); if (!U.length) this.ul.pick(); } }, tr(U.length ? 'Qatlamlarni boshqarish' : 'Fayldan qatlam qoʻshish (GeoJSON)')),
        h('span', { class: 't-small' }, tr('OSM da binolar boʻlmasa — oʻzingiznikini qoʻying: Archicad yoki QGIS dan binolar, aholi punkti va mahalla chegaralari, yer uchastkalari. Ular atrof radiusiga bogʻliq emas — butun hudud koʻrinadi.'))); }
    more.append(this.districtField());
    const rmN = doc.removed?.length ?? 0;
    more.append(h('div', { id: 'rmSt', class: 'col' },
      rmN ? h('div', { class: 'group' }, h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Olib tashlangan atrof binolari')), h('span', { class: 'v' }, `${rmN} ta`), h('button', { class: 'btn btn-sm', id: 'rmBack', onclick: () => this.restoreRemoved() }, tr('Qaytarish')))) : '',
      h('details', { class: 'how' }, h('summary', {}, svgIcon(IC.info), tr('Atrofdagi binoni qanday olib tashlayman')), h('div', {}, tr('Atrofdagi binoni bosing (Shift — bir nechtasini, Shift + sudrash — ramka bilan) va Delete ni bosing — sahnadan olib tashlanadi. Oʻng tugma — menyu.')))));
    // 02.12 (egasi: «qurilish qilayotgan odam qizil chiziq qayerdan oʻtganini bilishi kerak»): bosh reja zonalari va qizil chiziq koridorlari —
    // Davlat shaharsozlik kadastri geoportalidan, loyiha atrofi uchun; «Mening qatlamlarim» mexanizmi orqali (rang, afsona, tanlash, varaq)
    if (this.normSet() === 'UZ') {
      const gm = (doc.userLayers ?? []).find(isGenplanLayer), GP = this.ul.gp, st = gm?.cats.find(c => c.v === GP_STREET_LABEL)?.n ?? 0;
      const load = () => { void this.ul.loadGenplan(bboxAround(this.store.doc.origin, this.store.doc.context.radius), tr('Shahar bosh rejasi')).then(() => this.renderPanel()); this.renderPanel(); };
      const away = !!gm && !gpCovers(gm, bboxAround(doc.origin, doc.context.radius));
      body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Shahar bosh rejasi va qizil chiziqlar'))));
      if (gm) body.append(h('div', { class: 'group' }, h('div', { class: 'li', id: 'gpSt' },
        h('span', { class: 'k' }, h('b', {}, tf('${n} zona', { n: fmt(gm.count) })), st ? ` · ${tf('qizil chiziq koridori: ${n}', { n: fmt(st) })}` : '',
          h('span', { class: 'sub', 'data-notr': '' }, `${GENPLAN_SITE}, ${new Date(gm.added).toLocaleDateString('ru-RU')}`)))),
        (() => { const sm = gpSummary(doc.gpSite, (this.last?.d.siteHa ?? 0) * 1e4); if (!sm || sm.badShare < 0.02 || !doc.site || doc.gpSite?.site !== siteSig(doc.site)) return ''; const z = sm.bad[0];
          return h('div', { class: 'note warn', id: 'gpConflict' }, tf('Uchastkaning ${p} % i bosh rejada qurilish uchun moʻljallanmagan zonada: «${z}». Batafsil — meʼyorlar roʻyxatida «Uchastka shahar bosh rejasi zonasiga mosligi».', { p: fmt(sm.badShare * 100, 0), z: gpLabel(z.zona) + (z.strategiya ? ` · ${gpLabel(z.strategiya)}` : '') })); })(),
        away ? h('div', { class: 'note warn', id: 'gpAway' }, tr('Qatlam boshqa joy uchun yuklangan — loyiha joyida koʻrinmaydi.'))
          : st ? '' : h('span', { class: 't-small', id: 'gpNoStreet' }, tr('Bu shahar bosh rejasida qizil chiziq koridori alohida ajratilmagan.')),
        h('div', { class: 'row' },
          h('button', { class: away ? 'btn btn-sm btn-primary' : 'btn btn-sm', id: 'gpRefresh', disabled: GP.busy, onclick: load }, GP.busy ? kutYoz(tr('Shahar bosh rejasi yuklanmoqda…')) : tr(away ? 'Shu joy uchun yuklash' : 'Yangilash')),
          h('button', { class: 'btn btn-sm btn-ghost', id: 'gpManage', onclick: () => { const b2 = this.root.querySelector<HTMLElement>('#layPop'); if (this.pop?.dataset.for !== 'layPop') b2?.click(); } }, tr('Qatlamlarni boshqarish'))));
      else body.append(h('button', { class: 'btn btn-block', id: 'gpLoad', disabled: GP.busy, onclick: load }, GP.busy ? kutYoz(tr('Shahar bosh rejasi yuklanmoqda…')) : tr('Shahar bosh rejasini yuklash')),
        h('span', { class: 't-small' }, tr('Davlat shaharsozlik kadastri geoportalidan: funksional zonalar, qavat chegarasi va qizil chiziq koridorlari. Loyiha atrofi uchun yuklanadi.')));
      if (GP.err) body.append(h('div', { class: 'note bad', id: 'gpErr' }, tr(GP.err)));
      if (GP.failed) body.append(h('div', { class: 'note warn', id: 'gpPart' }, tf('${n} ta plitka kelmadi — qatlam toʻliq boʻlmasligi mumkin.', { n: GP.failed })));
      if (gm) body.append(h('div', { class: 'note', id: 'gpNote' }, tr('Maʼlumot uchun: bu rasmiy koʻchirma emas. Aniq qizil chiziq batafsil rejalashtirish loyihasi va arxitektura-rejalashtirish topshirigʻida belgilanadi.')));
      // 09.12 (egasi): yer uchastkalari — Kadastr agentligi geoportali (open.ngis.uz); faqat chegara, yer turi, turar / noturar (ega maʼlumoti olinmaydi).
      // Sukut — kontur (bosh reja zonalari ustida oʻqiladi), rang — tugma bilan; uchastkani bosib — loyiha chegarasi qilib olish
      { const km = (doc.userLayers ?? []).find(isKadastrLayer), KD = this.ul.kd, bb = bboxAround(doc.origin, doc.context.radius);
        const load = () => { void this.ul.loadKadastr(bboxAround(this.store.doc.origin, this.store.doc.context.radius), tr('Yer uchastkalari (kadastr)')).then(() => this.renderPanel()); this.renderPanel(); };
        const away = !!km && !gpCovers(km, bb), data = km ? this.ul.data.get(km.id) : undefined;
        body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Yer uchastkalari (kadastr)'))));
        if (km) {
          const turar = data ? data.filter(f => f.p.turi === KD_YAKKA || f.p.turi === KD_KOP).length : 0, mode = kdModeOf(km);
          body.append(h('div', { class: 'group' }, h('div', { class: 'li', id: 'kdSt' },
            h('span', { class: 'k' }, h('b', {}, tf('${n} uchastka', { n: fmt(km.count) })), data ? ` · ${tf('turar: ${a}, noturar: ${b}', { a: fmt(turar), b: fmt(data.length - turar) })}` : '',
              h('span', { class: 'sub', 'data-notr': '' }, `${KADASTR_SITE}, ${new Date(km.added).toLocaleDateString('ru-RU')}`)))),
            h('span', { class: 't-small' }, tr('Rang')),
            h('div', { class: 'seg sm seg-flex', role: 'group', id: 'kdMode', style: 'width:100%', 'aria-label': tr('Uchastkalar rangi') },
              ...([['kontur', 'Kontur'], ['turi', 'Turar / noturar'], ['maqsad', 'Yer turi']] as [KdMode, string][]).map(([k, t]) => h('button', { 'data-kd': k, 'aria-pressed': k === mode, style: 'flex:auto;white-space:nowrap', onclick: () => { this.ul.kdMode(km.id, k); this.renderPanel(); } }, tr(t)))),
            mode === 'kontur' ? '' : h('div', { class: 'col', id: 'kdLegend', style: 'gap:3px' }, ...km.cats.slice(0, 12).map(c => h('div', { class: 'row', style: 'gap:8px;align-items:center;font-size:12px' },
              h('i', { style: `display:inline-block;width:12px;height:12px;border-radius:3px;flex:none;background:#${c.color.toString(16).padStart(6, '0')};opacity:${c.on ? 1 : 0.3}` }),
              h('span', { style: 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', title: c.label }, c.label), h('span', { class: 't-small' }, fmt(c.n))))),
            away ? h('div', { class: 'note warn', id: 'kdAway' }, tr('Qatlam boshqa joy uchun yuklangan — loyiha joyida koʻrinmaydi.')) : '',
            h('div', { class: 'row' },
              h('button', { class: away ? 'btn btn-sm btn-primary' : 'btn btn-sm', id: 'kdRefresh', disabled: KD.busy, onclick: load }, KD.busy ? kutYoz(tr('Uchastkalar yuklanmoqda…')) : tr(away ? 'Shu joy uchun yuklash' : 'Yangilash'))),
            h('span', { class: 't-small' }, tr('Uchastkani bosing — pasport va «Loyiha chegarasi qilib olish».')));
        } else body.append(h('button', { class: 'btn btn-block', id: 'kdLoad', disabled: KD.busy, onclick: load }, KD.busy ? kutYoz(tr('Uchastkalar yuklanmoqda…')) : tr('Kadastr uchastkalarini yuklash')),
          h('span', { class: 't-small' }, tr('Kadastr agentligi geoportalidan (open.ngis.uz): uchastka chegaralari, yer turi, turar yoki noturar. Loyiha atrofi uchun yuklanadi.')));
        if (KD.err) body.append(h('div', { class: 'note bad', id: 'kdErr' }, tr(KD.err)));
        // 12.12: qaysi qatlam javob bermagani aniq aytiladi (NGIS NOTURAR osilib qolardi — «faqat turar chiqyapti» deb oʻylanardi)
        if (KD.failedSrc.includes('NOTURAR')) body.append(h('div', { class: 'note warn', id: 'kdPart' }, KD.kept ? tf('Noturar uchastkalar portali (NGIS) hozir javob bermadi — oldin yuklangan ${n} ta noturar uchastka koʻrsatilmoqda. Keyinroq «Yangilash» ni bosing.', { n: fmt(KD.kept) }) : tr('Noturar uchastkalar portali (NGIS) hozir javob bermadi — faqat turar uchastkalar koʻrsatilmoqda. Keyinroq «Yangilash» ni bosing.')));
        else if (KD.failedSrc.includes('TURAR')) body.append(h('div', { class: 'note warn', id: 'kdPart' }, tr('Turar uchastkalar portali (NGIS) hozir javob bermadi — keyinroq «Yangilash» ni bosing.')));
        { const rest = KD.failedSrc.filter(q => q !== 'TURAR' && q !== 'NOTURAR').map(q => tr(KD_LAYER_TURI[q] ?? q));
          if (rest.length) body.append(h('div', { class: 'note warn', id: 'kdPartOther' }, tf('Ayrim qatlamlar hozir javob bermadi: ${q}. Keyinroq «Yangilash» ni bosing.', { q: rest.join(', ') }))); }
        if (KD.cut) body.append(h('div', { class: 'note warn', id: 'kdCut' }, tr('Hudud katta yoki portal qisman javob berdi — qatlam toʻliq boʻlmasligi mumkin. Radiusni kichraytiring.')));
        if (km) body.append(h('div', { class: 'note', id: 'kdNote' }, tr('Maʼlumot uchun: bu rasmiy koʻchirma emas. Uchastka chegarasi va maqsadi — kadastr hujjatlari va joyidagi oʻlchov bilan aniqlanadi.'))); }
    }
    body.append(more);
  }

  /* ---------- 3-bosqich: quyosh, soyalar, insolyatsiya ---------- */
  private sunDate = '03-22';
  private insolRule: Result | null = null;
  private sunTime = 14;
  /** 02.11: oxirgi insolyatsiya xaritasi — «Insolyatsiya» varagʻi uchun (qayta hisoblamaydi: tanga sarflanadi) */
  private insolGrid: { pts: XY[]; hours: Float32Array; cell: number; date: string; buildings: unknown } | null = null;
  private insol: { busy: boolean; stats: { mean: number; ge2: number; ge3: number; bins: number[]; n: number; date: string } | null } = { busy: false, stats: null };
  private sunW: Worker | null = null;

  private applySun(): void {
    const [m, d] = this.sunDate.split('-').map(Number), o = this.store.doc.origin;
    const p = sunPosition(localToUtcAt(2026, m, d, this.sunTime, o[1], o[0]), o[1], o[0]);
    this.scene.setSun(p.alt, p.az);
    this.scene.setLiveShadows((this.step.id === 'quyosh' || this.sahna) && p.alt > 0);   // L9: faqat shu qadamda (surgich onchange qadam almashgach ham kelishi mumkin); 07.12 — va taqdimot rejimida
    const t = this.el.panel.querySelector<HTMLElement>('#sunInfo');
    if (t) t.textContent = `${String(Math.floor(this.sunTime)).padStart(2, '0')}:${String(Math.round(this.sunTime % 1 * 60)).padStart(2, '0')} · balandlik ${fmt(p.alt, 1)}° · azimut ${fmt(p.az, 0)}°`;
  }

  /** Loyiha binolari + saqlanadigan + atrofdagi mavjud binolar (qutidan `margin` m gacha) prizmalari */
  private aroundPrisms(x0: number, y0: number, x1: number, y1: number, margin: number): { ring: XY[]; top: number }[] {
    const doc = this.store.doc, fr = frame(doc.origin), b = this.ctxMgr.current, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rad = Math.hypot(x1 - x0, y1 - y0) / 2 + margin;
    const keepIds = new Set(this.scene.inSite.map(x => x.id)), rmIds = new Set(doc.removed ?? []);
    const extra = (b?.osm.buildings ?? []).map(x => ({ rings: x.rings.map(r => r.map(fr.toLocal)), h: x.h, id: x.id }))
      .filter(x => !keepIds.has(x.id) && !rmIds.has(x.id) && Math.hypot(x.rings[0][0][0] - cx, x.rings[0][0][1] - cy) < rad);
    return this.scene.prisms(doc, extra);
  }

  private async runInsolation(): Promise<void> {
    const doc = this.store.doc; if (!doc.site) return;
    if (!await useHeavy('sun')) return;   // haftalik bepul yoki tanga
    const fr = frame(doc.origin), site = doc.site.rings.map(r => r.map(fr.toLocal));
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of site[0]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const cell = Math.max(2, Math.sqrt((x1 - x0) * (y1 - y0) / 7000));
    const prisms = this.aroundPrisms(x0, y0, x1, y1, 300);
    const inB = (p: XY) => prisms.some(pr => pointIn(p, [pr.ring]));
    const pts: XY[] = [];
    for (let x = x0 + cell / 2; x < x1; x += cell) for (let y = y0 + cell / 2; y < y1; y += cell) { const p: XY = [x, y]; if (pointIn(p, site) && !inB(p)) pts.push(p); }
    const z = pts.map(p => this.scene.H(p[0], p[1]));
    const [m, d] = this.sunDate.split('-').map(Number), steps = daySteps(2026, m, d, doc.origin[1], doc.origin[0]);
    this.insol = { busy: true, stats: null }; this.renderPanel();
    let hours: Float32Array, run: Float32Array;
    try {
      this.sunW ??= new Worker(new URL('../workers/sun.worker.ts', import.meta.url), { type: 'module' });
      [hours, run] = await new Promise<[Float32Array, Float32Array]>((ok, no) => { const w = this.sunW!; w.onmessage = e => ok([e.data.hours, e.data.run]); w.onerror = e => no(e); w.postMessage({ id: 1, pts, z, prisms, steps, run: true }); });
    } catch { run = new Float32Array(pts.length); hours = insolation(pts, z, prisms, steps, 400, run); }
    const bins = INSOL_BINS.map(() => 0); let sum = 0, ge2 = 0, ge3 = 0;
    hours.forEach(hh => { sum += hh; if (hh >= 2) ge2++; if (hh >= 3) ge3++; let k = 0; INSOL_BINS.forEach(([t], i) => { if (hh >= t) k = i; }); bins[k]++; });
    const n = hours.length || 1;
    // 04.11 (audit): 95-band — «uzluksiz»: jami soat emas, eng uzun uzluksiz quyoshli davr
    let ge05 = 0, ge1 = 0; run.forEach(hh => { if (hh >= 0.5 - 1e-6) ge05++; if (hh >= 1 - 1e-6) ge1++; });
    const inPeriod = this.sunDate === '03-22' || this.sunDate === '09-22';
    this.insolRule = {
      id: 'insol-territory', title: 'Uy atrofidagi hudud insolyatsiyasi',
      source: { doc: 'SanQvaN 0102-25', edition: '2025', clause: '95-band (22.03–22.09: uy atrofidagi hududda kamida 0,5 — 1 soat uzluksiz)', verified: true },
      ...(!inPeriod ? { status: 'na' as const, note: 'Davr chegarasi — 22 mart yoki 22 sentabr sanasini tanlab hisoblang (eng qisqa kun).' }
        : { status: (ge1 === n ? 'pass' : ge05 === n ? 'review' : 'fail') as Result['status'], ...(ge1 < n ? { where: { pts: pts.filter((_, i) => run[i] < 1 - 1e-6).slice(0, 600) } } : {}), value: ge1 / n * 100, unit: '% ≥ 1 soat', limit: '100',
            note: `${fmt(ge05 / n * 100, 0)} % nuqta ≥ 0,5 soat, ${fmt(ge1 / n * 100, 0)} % — ≥ 1 soat uzluksiz (uchastka yer sathi, binolar dogʻidan tashqari). Xonalar uchun 2 soat uzluksiz (95-band) — «Kvartiralar» qadamida (deraza nuqtalari boʻyicha).` }),
    };
    this.insol = { busy: false, stats: { mean: sum / n, ge2: ge2 / n, ge3: ge3 / n, bins: bins.map(v => v / n), n: hours.length, date: this.sunDate } };
    this.scene.setInsolation(pts, hours, cell);
    this.insolGrid = { pts, hours, cell, date: this.sunDate, buildings: doc.buildings };
    void cachePut<InsolSaved>(`insol:${doc.id}`, { sig: insolSig(doc), date: this.sunDate, cell, pts: Array.from(pts.flat()), hours: Array.from(hours), stats: this.insol.stats!, rule: this.insolRule }).catch(() => undefined);
    this.renderPanel();
  }
  /** 05.12 (qayta sinov N8): insolyatsiya pullik hisob (tanga) — natija brauzerda loyiha boʻyicha saqlanadi va qayta ochilganda tiklanadi.
   *  Uchastka yoki binolar oʻzgargan boʻlsa — «eskirgan» belgisi bilan (varaqda ham), jim emas. */
  private async restoreInsol(): Promise<void> {
    const doc = this.store.doc; if (this.insolGrid) return;
    const v = await cacheGet<InsolSaved>(`insol:${doc.id}`).catch(() => null); if (!v || this.insolGrid || this.store.doc.id !== doc.id) return;
    const pts: XY[] = []; for (let i = 0; i + 1 < v.pts.length; i += 2) pts.push([v.pts[i], v.pts[i + 1]]);
    const hours = Float32Array.from(v.hours); if (pts.length !== hours.length) return;
    const cur = this.store.doc, fresh = v.sig === insolSig(cur);
    this.insolGrid = { pts, hours, cell: v.cell, date: v.date, buildings: fresh ? cur.buildings : null };
    this.insol = { busy: false, stats: v.stats }; this.insolRule = fresh ? v.rule : null;
    if (this.step.id === 'quyosh') { this.scene.setInsolation(pts, hours, v.cell); this.renderPanel(); }
  }

  /* ---------- shamol ---------- */
  private climate: Climate | null = null;
  private windDir: number | null = null;
  private wind: { busy: boolean; mode: 'ratio' | 'lawson'; stats: { cls: number[]; amp: number; n: number; dir: number; p95: number } | null; pts?: XY[]; ratio?: number[]; cell?: number } = { busy: false, mode: 'lawson', stats: null };
  private windW: Worker | null = null;
  /** 17.12 jonli shamol oqimi (sxematik, videokartada): yoqilgan, sahna qatlami, qayta hisob taymeri */
  private windLiveOn = false;
  private windLive: import('../scene/windlive').WindLive | null = null;
  private windLiveT = 0;
  /** Jonli oqim: runWind bilan bir xil hudud (uchastka qutisi + atrof binolari), tanlangan yoʻnalish boʻyicha; binolar oʻzgarsa qayta chaqiriladi */
  private async windLiveRun(): Promise<void> {
    const doc = this.store.doc, now = this.windNow(), cl = this.climate;
    if (!this.windLiveOn || this.step.id !== 'quyosh' || this.sahna || !doc.site || !now || !cl) { this.windLiveOff(); return; }
    const { WindLive } = await import('../scene/windlive');
    if (!this.windLiveOn || this.step.id !== 'quyosh') return;
    this.windLive ??= new WindLive(this.scene.renderer);
    if (!this.windLive.ok) { this.renderPanel(); return; }
    const fr = frame(doc.origin), site = doc.site.rings.map(r => r.map(fr.toLocal));
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of site[0]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const ext = Math.hypot(x1 - x0 + 120, y1 - y0 + 120) + 360, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.min(800, ext / 2), keepIds = new Set(this.scene.inSite.map(x => x.id)), rmIds = new Set(doc.removed ?? []);
    const extra = (this.ctxMgr.current?.osm.buildings ?? []).map(x => ({ rings: x.rings.map(r => r.map(fr.toLocal)), h: x.h, id: x.id })).filter(x => !keepIds.has(x.id) && !rmIds.has(x.id) && Math.hypot(x.rings[0][0][0] - cx, x.rings[0][0][1] - cy) < R + 50);
    const st = now.st, dir = this.windDir ?? prevailing(st).deg, k = Math.round(dir / 22.5) % 16, row = st.rose[k] ?? [], tot = row.reduce((a, b) => a + b, 0);
    const mids = cl.bins.map((b, i) => i < cl.bins.length - 1 ? (b + cl.bins[i + 1]) / 2 : b + 1), v = tot > 0 ? row.reduce((a, b, i) => a + b * (mids[i] ?? 0), 0) / tot : st.mean;
    this.windLive.set({ prisms: this.scene.prisms(doc, extra), H: this.scene.H, cx, cy, R, deg: dir, v, dark: isDark() });
    const lw = this.windLive; this.scene.setLive(lw.root, dt => lw.step(dt));
  }
  private windLiveOff(): void { clearTimeout(this.windLiveT); if (this.windLive) { this.scene.setLive(null); this.windLive.dispose(); this.windLive = null; } }
  /** 34-band: uzoq joyda ERA5 (server orqali) — joy kaliti, natija, yuklanmoqda */
  private era: { key: string; v: WindAt | null; busy: boolean; t?: number } | null = null;
  /** Hisob uchun shamol stansiyasi: yaqin EPW yoki ERA5 (tayyor boʻlsa) */
  private windNow(): { st: Station; km: number; src: WindSrc } | null {
    if (!this.climate) return null;
    const o = this.store.doc.origin, n = nearestStation(this.climate, o[0], o[1]);
    if (n.km <= WIND_MAX_KM) return { st: n.s, km: n.km, src: 'epw' };
    const e = this.era; return e && e.key === `${o[0].toFixed(4)},${o[1].toFixed(4)}` && e.v?.kind === 'ok' ? { st: e.v.s, km: e.v.km, src: e.v.src } : null;
  }
  private loadEra(): void {
    const o = this.store.doc.origin, key = `${o[0].toFixed(4)},${o[1].toFixed(4)}`;
    if (!this.climate || (this.era && this.era.key === key && (this.era.busy || this.era.v?.kind !== 'pending' || Date.now() < (this.era.t ?? 0)))) return;
    this.era = { key, v: this.era?.key === key ? this.era.v : null, busy: true };
    void windAt(this.climate, o[0], o[1]).then(v => {
      if (this.era?.key !== key) return;
      this.era = { key, v, busy: false, t: Date.now() + 20_000 };
      if (v.kind === 'pending') setTimeout(() => { if (this.era?.key === key && this.step.id === 'quyosh') { this.loadEra(); } }, 20_500);
      this.renderPanel();
    });
  }

  private async loadClimate(): Promise<void> {
    if (this.climate) return;
    try { const r = await fetch('./climate/uz_climate.json'); this.climate = await r.json(); } catch { toast('Iqlim maʼlumoti yuklanmadi'); }
    this.renderPanel();
  }

  private windRose(st: Station): SVGSVGElement {
    const NS = 'http://www.w3.org/2000/svg', S = 170, c = S / 2, R = 72, svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${S} ${S}`); svg.setAttribute('width', '100%'); svg.setAttribute('class', 'rose');
    const max = Math.max(...st.rose.map(r => r.reduce((a, b) => a + b, 0)));
    const COLS = ['#d6e6f2', '#a9cbe3', '#72a7cf', '#3f7fb5', '#215a8f', '#0f3460'];
    const el = (tag: string, a: Record<string, string | number>) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, String(a[k])); svg.appendChild(e); return e; };
    [0.33, 0.66, 1].forEach(f => el('circle', { cx: c, cy: c, r: R * f, fill: 'none', stroke: 'var(--line)', 'stroke-width': 0.6 }));
    st.rose.forEach((bins, k) => {
      let acc = 0; const a0 = (k * 22.5 - 9) * Math.PI / 180, a1 = (k * 22.5 + 9) * Math.PI / 180;
      bins.forEach((v, b) => {
        if (v <= 0) return; const r0 = R * Math.sqrt(acc / max), r1 = R * Math.sqrt((acc + v) / max); acc += v;
        const P = (r: number, a: number) => `${c + r * Math.sin(a)},${c - r * Math.cos(a)}`;
        el('path', { d: `M${P(r0, a0)} L${P(r1, a0)} A${r1},${r1} 0 0 1 ${P(r1, a1)} L${P(r0, a1)} A${r0},${r0} 0 0 0 ${P(r0, a0)} Z`, fill: COLS[b] });
      });
    });
    [['Sh', 0], ['Shq', 90], ['J', 180], ['G', 270]].forEach(([t, d]) => { const a = Number(d) * Math.PI / 180, e = el('text', { x: c + (R + 9) * Math.sin(a), y: c - (R + 9) * Math.cos(a) + 3.5, 'text-anchor': 'middle', 'font-size': 9, fill: 'var(--muted)' }); e.textContent = String(t); });
    if (this.windDir != null) { const a = this.windDir * Math.PI / 180; el('line', { x1: c + R * Math.sin(a), y1: c - R * Math.cos(a), x2: c, y2: c, stroke: '#d9534f', 'stroke-width': 1.6, 'marker-end': '' }); }
    return svg;
  }

  private async runWind(): Promise<void> {
    track('mr/calc/wind');
    const doc = this.store.doc, st = this.windNow()?.st; if (!doc.site || !st) return;
    if (!await useHeavy('wind')) return;   // haftalik sinov yoki tanga
    const fr = frame(doc.origin), site = doc.site.rings.map(r => r.map(fr.toLocal));
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of site[0]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const m = 60, box: [number, number, number, number] = [x0 - m, y0 - m, x1 + m, y1 + m];
    const ext = Math.hypot(box[2] - box[0], box[3] - box[1]) + 360, cell = Math.max(2, ext / 170);
    const b = this.ctxMgr.current, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rad = ext / 2 + 50, keepIds = new Set(this.scene.inSite.map(x => x.id)), rmIds = new Set(doc.removed ?? []);
    const extra = (b?.osm.buildings ?? []).map(x => ({ rings: x.rings.map(r => r.map(fr.toLocal)), h: x.h, id: x.id })).filter(x => !keepIds.has(x.id) && !rmIds.has(x.id) && Math.hypot(x.rings[0][0][0] - cx, x.rings[0][0][1] - cy) < rad);
    const rings = this.scene.prisms(doc, extra).map(p => p.ring);
    const dir = this.windDir ?? prevailing(st).deg;
    this.wind = { ...this.wind, busy: true, stats: null }; this.renderPanel();
    const job: WindJob = { rings, box, fromDeg: dir, cell, steps: 2200 };
    let out: WindOut;
    try {   // 06.11: har qanday xatoda «Hisoblanmoqda…» da qotib qolmasin
    try {
      this.windW ??= new Worker(new URL('../workers/wind.worker.ts', import.meta.url), { type: 'module' });
      out = await new Promise<WindOut>((ok, no) => { const w = this.windW!; w.onmessage = e => ok(e.data.out); w.onerror = e => no(e); w.postMessage({ id: 1, job }); });
    } catch { out = windField(job); }
    // uchastka va 40 m atrofi boʻyicha nuqtalar
    const pts: XY[] = [], ratio: number[] = [], step = Math.max(2.5, cell), inB = (p: XY) => rings.some(r => pointIn(p, [r]));
    for (let x = x0 - 40; x < x1 + 40; x += step) for (let y = y0 - 40; y < y1 + 40; y += step) { const p: XY = [x, y]; if (inB(p)) continue; pts.push(p); ratio.push(sampleWind(out, p)); }
    const p95 = st.p95 * PED_FACTOR, cls = LAWSON.map(() => 0); let amp = 0, n = 0;
    pts.forEach((p, i) => { if (!pointIn(p, site)) return; n++; cls[lawsonClass(ratio[i] * p95)]++; if (ratio[i] > 1.2) amp++; });
    this.wind = { busy: false, mode: this.wind.mode, stats: { cls: cls.map(v => v / Math.max(1, n)), amp: amp / Math.max(1, n), n, dir, p95 }, pts, ratio, cell: step };
    this.showWind(); this.renderPanel();
    } catch (e) { console.error(e); this.wind = { ...this.wind, busy: false, stats: null }; this.renderPanel(); toast(tr('Shamol hisobi bajarilmadi — qayta urinib koʻring.')); }
  }

  private showWind(): void {
    const w = this.wind; if (!w.pts || !w.ratio || !w.stats) return;
    const ramp = (r: number) => r < 0.4 ? 0x2b3a67 : r < 0.7 ? 0x4a6fa5 : r < 0.9 ? 0x7fb3c8 : r < 1.1 ? 0xe8e4c9 : r < 1.3 ? 0xf6c86b : r < 1.5 ? 0xf29a4a : 0xd9534f;
    const cols = w.mode === 'ratio' ? w.ratio.map(ramp) : w.ratio.map(r => LAWSON[lawsonClass(r * w.stats!.p95)][1]);
    this.scene.setGroundMap(w.pts, cols, w.cell);
  }

  private windSection(body: HTMLElement): void {
    if (!this.climate) { void this.loadClimate(); body.append(h('span', { class: 't-small' }, kutYoz(tr('Iqlim maʼlumoti yuklanmoqda…')))); return; }
    const doc = this.store.doc, now = this.windNow();
    if (!now) {
      // yaqin stansiya yoʻq — ERA5 (server orqali)
      this.loadEra();
      const n = nearestStation(this.climate, doc.origin[0], doc.origin[1]), e = this.era?.v;
      body.append(h('div', { class: 'col', id: 'windBox' }, h('div', { class: 'glabel' }, h('span', {}, tr('Shamol')), h('span', {}, 'ERA5 · NASA POWER')),
        !e || this.era?.busy ? h('div', { class: 'note', id: 'windEra' }, kutYoz(tr('Global shamol maʼlumoti (ERA5, NASA POWER) yuklanmoqda…')))
          : e.kind === 'pending' ? h('div', { class: 'note', id: 'windEra' }, tr(e.src === 'power' ? 'NASA POWER maʼlumoti tayyorlanmoqda — bir necha daqiqada oʻzi yangilanadi.' : 'ERA5 maʼlumoti tayyorlanmoqda (Copernicus navbati) — bir necha daqiqada oʻzi yangilanadi.'))
            : h('div', { class: 'note warn', id: 'windFar' }, tf('Eng yaqin iqlim stansiyasi (${n}) ${k} km uzoqda — bu hudud uchun shamol maʼlumoti ishonchli emas.', { n: n.s.name.replace(/\./g, ' '), k: fmt(n.km, 0) }), ' ', tr('Global shamol maʼlumoti (ERA5, NASA POWER) hozir olinmadi.'))));
      return;
    }
    const { st, km, src } = now, pv = prevailing(st);
    const dir = this.windDir ?? pv.deg;
    const sel = dropdown({ id: 'windDir', 'aria-label': tr('Hisob yoʻnalishi (qayerdan esadi)'), onchange: v => { this.windDir = Number(v); void this.windLiveRun(); this.renderPanel(); } },
      Array.from({ length: 16 }, (_, k) => ({ value: String(k * 22.5), label: `${rumbName(k)} (${k * 22.5}°) · ${fmt(st.rose[k].reduce((a, b) => a + b, 0) * 100, 0)} %${k === pv.k ? ' — ' + tr('ustun') : ''}`, selected: Math.abs(k * 22.5 - dir) < 1 })));
    body.append(h('div', { class: 'col', id: 'windBox' },
      h('div', { class: 'glabel' }, h('span', {}, tr('Shamol')), h('span', { id: 'windStn' }, `${src !== 'epw' ? st.name : st.name.replace(/\./g, ' ')} · ${fmt(km, 0)} km`)),
      h('div', { class: 'group flat', style: 'padding:10px 12px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px' },
        h('div', { class: 'kpi' }, h('b', {}, `${fmt(st.mean, 1)} m/s`), h('span', {}, `${tr('oʻrtacha')} · ${tr('shtil')} ${fmt(st.calm * 100, 0)} %`)),
        h('div', { class: 'kpi', style: 'grid-column:1 / -1;order:3' }, h('b', {}, `${rumbName(pv.k)}`), h('span', {}, `${tr('ustun yoʻnalish')} · ${fmt(pv.share * 100, 0)} %`)),
        h('div', { class: 'kpi' }, h('b', {}, `${fmt(st.p95, 1)} m/s`), h('span', {}, tr('5 % vaqt oshadi')))),
      this.windRose(st),
      h('span', { class: 't-small', id: 'windSrc', title: srcAttr(src) }, tr(windSrcLine(src)), src === 'era5' || src === 'power' ? ` ${srcAttr(src)}.` : ' (climate.onebuilding.org)'),   // 10.12: TMYx toʻliq iqtibosi — sichqoncha ostida
      h('div', { class: 'field' }, h('label', {}, tr('Hisob yoʻnalishi (qayerdan esadi)')), sel),
      // 17.12 jonli oqim: sxematik, bepul, tahrir paytida shu zahoti; 22.12: aniq (LBM) hisob bilan bitta sarlavha ostida
      h('div', { class: 'glabel' }, h('span', {}, tr('Shamol oqimi'))),
      h('div', { class: 'seg sm', role: 'group', id: 'windLive', 'aria-label': tr('Jonli oqim') }, ...([[false, 'Oʻchiq'], [true, 'Jonli oqim']] as const).map(([v, t]) => h('button', { type: 'button', 'aria-pressed': this.windLiveOn === v, onclick: () => { this.windLiveOn = v; void this.windLiveRun(); this.renderPanel(); } }, tr(t)))),
      h('button', { class: 'btn btn-block', id: 'windGo', disabled: this.wind.busy, onclick: () => void this.runWind() }, this.wind.busy ? kutYoz(tr('Hisoblanmoqda… (5–15 s)')) : tr('Shamol oqimi (piyoda sathi)'), this.wind.busy ? '' : this.ptag('wind')),
      h('span', { class: 't-small', id: 'windLiveNote' }, tr(this.windLiveOn && this.windLive && !this.windLive.ok ? 'Bu qurilmada jonli oqim mavjud emas (WebGL2 kerak).' : 'Jonli oqim — sxematik (CFD emas): bino surilganda yoki balandligi oʻzgarganda shu zahoti yangilanadi, baland bino panasi uzunroq. Aniq baho — yuqoridagi LBM hisobi (Lawson).'))));
    const w = this.wind.stats;
    if (w) {
      body.append(h('div', { class: 'seg sm', role: 'group' }, ...([['lawson', 'Qulaylik (Lawson)'], ['ratio', 'Tezlik nisbati']] as const).map(([k, t]) => h('button', { 'aria-pressed': this.wind.mode === k, onclick: () => { this.wind.mode = k; this.showWind(); this.renderPanel(); } }, tr(t)))),
        h('div', { class: 'col', id: 'windSt' }, h('b', { style: 'font-size:12.5px' }, tf('${rumbName(Math.round(w.dir / 22.5) % 16)} shamoli: uchastkaning ${fmt(w.amp * 100, 0)} % ida tezlik 1,2× dan oshadi', { 'rumbName(Math.round(w.dir / 22.5) % 16)': rumbName(Math.round(w.dir / 22.5) % 16), 'fmt(w.amp * 100, 0)': fmt(w.amp * 100, 0) })), h('span', { class: 't-small' }, tf('Piyoda sathi (1,5 m) 5 % tezligi ochiq joyda ≈ ${fmt(w.p95, 1)} m/s', { 'fmt(w.p95, 1)': fmt(w.p95, 1) }))),
        this.wind.mode === 'lawson'
          ? h('div', { class: 'leg' }, ...LAWSON.map(([, c, t], i) => h('div', {}, h('i', { style: `background:#${c.toString(16).padStart(6, '0')}` }), h('span', {}, tr(t)), h('b', {}, `${fmt(w.cls[i] * 100, 0)} %`))))
          : h('div', { class: 'leg' }, ...[['< 0,4 pana', 0x2b3a67], ['0,7–0,9', 0x7fb3c8], ['0,9–1,1 ochiq joydek', 0xe8e4c9], ['1,3–1,5', 0xf29a4a], ['> 1,5 tezlashish', 0xd9534f]].map(([t, c]) => h('div', {}, h('i', { style: `background:#${(c as number).toString(16).padStart(6, '0')}` }), h('span', {}, tr(String(t)))))),
        h('button', { class: 'btn btn-sm btn-ghost', onclick: () => { this.wind.stats = null; this.scene.setGroundMap(null); this.renderPanel(); } }, tr('Xaritani yashirish')));
    }
  }

  /* ===== 7-qadam: Quyosh va shamol (MR-Q2) ===== */
  private quyoshPanel(body: HTMLElement): void {
    const DATES: [string, string, string][] = [['03-22', '22 mart', '22 mar'], ['04-22', '22 aprel', '22 apr'], ['06-22', '22 iyun', '22 iyn'], ['09-22', '22 sentabr', '22 sen'], ['12-22', '22 dekabr', '22 dek']];
    body.append(
      h('div', { class: 'glabel' }, h('span', {}, tr('Sana'))),
      h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Sana') }, ...DATES.map(([k, t, s]) => h('button', { 'aria-pressed': this.sunDate === k, 'data-date': k, title: tr(t), onclick: () => { this.sunDate = k; this.applySun(); this.renderPanel(); } }, tr(s)))),
      h('div', { class: 'group flat', style: 'padding:10px 12px;display:flex;flex-direction:column;gap:6px' },
        h('span', { class: 'num', id: 'sunInfo', style: 'font-size:13px;font-weight:600' }),
        range({ min: 5, max: 20, step: 0.25, value: this.sunTime, id: 'sunTime', 'aria-label': tf('Vaqt (${p})', { p: placeLabel(placeOf(this.store.doc.origin[0], this.store.doc.origin[1]), getLang()) }), oninput: v => { this.sunTime = v; this.applySun(); } }),
        h('div', { class: 'row t-small', style: 'justify-content:space-between' }, h('span', {}, '05:00'), h('span', { class: 't-small', style: 'flex:1;text-align:center' }, tf('Vaqt (${p})', { p: placeLabel(placeOf(this.store.doc.origin[0], this.store.doc.origin[1]), getLang()) })), h('span', {}, '20:00'))),
      h('button', { class: 'btn btn-primary btn-block', id: 'insolGo', disabled: this.insol.busy, onclick: () => void this.runInsolation() }, this.insol.busy ? kutYoz(tr('Hisoblanmoqda…')) : tr('Insolyatsiya xaritasi (uchastka)'), this.insol.busy ? '' : this.ptag('sun')));
    const st = this.insol.stats;
    if (st) {
      const dt = DATES.find(x => x[0] === st.date)?.[1] ?? st.date;
      body.append(h('div', { class: 'col', id: 'insolSt' },
        h('b', { style: 'font-size:12.5px' }, `${tr(dt)}: ${tr('oʻrtacha')} ${fmt(st.mean, 1)} ${tr('soat quyosh')}`),
        h('span', { class: 't-small' }, `≥ 2 ${tr('soat')} — ${tr('uchastkaning')} ${fmt(st.ge2 * 100, 0)} %, ≥ 3 ${tr('soat')} — ${fmt(st.ge3 * 100, 0)} % (${fmt(st.n)} ${tr('nuqta, yer sathida')})`)),
        h('div', { class: 'leg' }, ...INSOL_BINS.map(([, c, t], i) => h('div', {}, h('i', { style: `background:#${c.toString(16).padStart(6, '0')}` }), h('span', {}, tr(t)), h('b', {}, `${fmt(st.bins[i] * 100, 0)} %`)))),
        h('button', { class: 'btn btn-sm btn-ghost', onclick: () => { this.insol.stats = null; this.scene.setInsolation(null); this.renderPanel(); } }, tr('Xaritani yashirish')));
    }
    // L10 (11.11): SanQvaN — Oʻzbekiston meʼyori; xorijiy meʼyorlar toʻplamida yorliq koʻrsatilmaydi (NYC loyihasida chiqardi)
    if (this.normSet() === 'UZ') body.append(h('span', { class: 'norm' }, svgIcon(IC.book), 'SanQvaN 0102-25 · 95-band'));
    this.windSection(body);
    body.append(h('details', { class: 'how' }, h('summary', {}, svgIcon(IC.info), tr('Usul va cheklovlar')), h('div', { class: 'col' },
      h('span', {}, tr('Hisob: 15 daqiqalik qadamlar, quyosh balandligi > 3°, loyiha binolari + saqlanadigan va atrofdagi (300 m) mavjud binolar. Meʼyor: SanQvaN 0102-25, 95-band — 22 mart – 22 sentabr davrida xonada 2 soat, uy atrofidagi hududda kamida 0,5 — 1 soat uzluksiz quyosh. Hudud natijasi reyestrga qoʻshiladi; xonalar (derazalar) — «Kvartiralar» qadamida.')),
      h('span', {}, tr('Usul: 2D Lattice Boltzmann, piyoda sathida, bitta yoʻnalish. Bino ustidan oqish, turbulentlik va daraxtlar hisobga olinmaydi — dastlabki loyiha uchun sifat bahosi (tunnel, pana, burchak zonalari). Qulaylik mezoni — Lawson (LDDC), xalqaro amaliyot; Oʻzbekiston meʼyori emas.')),
      h('span', { id: 'wind491' }, tr('ShNQ 2.07.01-23, 49¹-band (01/2-14 tahririda): shaharlarning bosh rejalarida ventilyatsiya yoʻlaklari nazarda tutiladi — ulardagi binolarning balandligi, zichligi va uzluksiz fronti shamolning erkin harakatini cheklamasligi kerak. Bu hisob yoʻlaklarni aniqlamaydi va tekshirmaydi — faqat shamol tezlashadigan va pana zonalarni sifat jihatidan koʻrsatadi.')))));
    queueMicrotask(() => this.applySun());
  }

  /* ---------- 4-bosqich: fasad va kvartiralar ---------- */
  private roomDepth = 6;
  /* ---------- 8-qadam: fasad va tom (dizayn B — sozlamalar roʻyxati) ---------- */
  private lookTarget: 'sel' | 'use' | 'all' = 'all';
  private lookUse = 'turar';
  private facOpen: string | null = 'mat';
  private fasadPanel(body: HTMLElement): void {
    const doc = this.store.doc, fr = frame(doc.origin), sel = doc.buildings.find(b => b.id === this.sel);
    const uses = [...new Set(doc.buildings.map(b => b.use))];
    if (this.lookTarget === 'sel' && !sel) this.lookTarget = 'all';
    if (!uses.includes(this.lookUse as Use) && uses.length) this.lookUse = uses[0];
    const ids = () => this.lookTarget === 'sel' && sel ? [sel.id] : this.lookTarget === 'use' ? doc.buildings.filter(b => b.use === this.lookUse).map(b => b.id) : doc.buildings.map(b => b.id);
    const list = doc.buildings.filter(b => ids().includes(b.id));
    const apply = (patch: Omit<Extract<Command, { type: 'styleBuildings' }>, 'type' | 'ids'>) => { const l = ids(); if (!l.length) { toast(tr('Binolar yoʻq')); return; } this.run(() => this.store.dispatch({ type: 'styleBuildings', ids: l, ...patch })); };
    // joriy qiymat: hammasida bir xil boʻlsa — oʻsha, aks holda «aralash» (null); koʻrinish uchun — eng koʻp uchragani
    const pick = <T,>(f: (b: Project['buildings'][number]) => T): { v: T | null; top: T | null } => {
      const m = new Map<T, number>(); list.forEach(b => { const v = f(b); m.set(v, (m.get(v) ?? 0) + 1); });
      const top = [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null; return { v: m.size === 1 ? top : null, top };
    };
    const mat = pick(b => b.mat ?? 'suvoq'), colP = pick(b => b.col ?? ''), win = pick(b => (b.win ?? 'klassik') as Win | 'yoq')   /* 05.12 (sinov 31): sukut — sahnadagi kabi klassik derazalar (panel «koʻrsatilmaydi» derdi) */, bal = pick(b => b.bal ?? 'yoq'), shape = pick(b => roofShape(b.roof)), cover = pick(b => roofCover(b)), useTop = roofUseOf(list.find(b => roofCover(b) === cover.top) ?? list[0] ?? {}), par = pick(b => b.parapet ?? 0), shd = pick(b => b.shade ?? 'yoq'), wpat = pick(b => b.winPat ?? 'qator'), bpat = pick(b => b.balPat ?? 'har2');
    const any = list.length > 0;
    // jonli fasad koʻrinishi
    body.append(h('div', { class: 'fpv', id: 'facPreview', role: 'img', 'aria-label': tr('Fasad koʻrinishi'), html: facadePreview({ mat: (mat.top ?? 'suvoq') as Mat, col: colP.top || undefined, ...(() => { const m = new Map<Mat, number>(), f = new Map<number, number>(); list.forEach(b => { if (b.base && b.floors >= 2) { m.set(b.base.mat, (m.get(b.base.mat) ?? 0) + 1); const k = baseFloors(b); f.set(k, (f.get(k) ?? 0) + 1); } }); const top = <T,>(x: Map<T, number>) => [...x].sort((a, b) => b[1] - a[1])[0]?.[0]; return { base: top(m), baseN: top(f) }; })(), win: (win.top ?? 'yoq') as Win | 'yoq', bal: (bal.top ?? 'yoq') as Bal, shape: shape.top ?? 'tekis', cover: coverLook(useTop), parapet: par.top ?? 0, shade: (shd.top ?? 'yoq') as Shade | 'yoq' }) }));
    // qaysi binolarga
    const useSel = dropdown({ id: 'lookUse', 'aria-label': tr('Funksiya'), onchange: v => { this.lookUse = v; this.renderPanel(); } }, uses.map(u => ({ value: u, label: useDef(u).name, selected: u === this.lookUse })));
    body.append(h('div', { class: 'group flat', style: 'padding:8px;display:flex;flex-direction:column;gap:8px' },
      h('div', { class: 'seg', role: 'group', id: 'lookSeg', 'aria-label': tr('Qaysi binolarga') },
        h('button', { 'data-look': 'sel', 'aria-pressed': this.lookTarget === 'sel', disabled: !sel, title: sel ? '' : tr('Sahnada binoni bosing'), onclick: () => { this.lookTarget = 'sel'; this.renderPanel(); } }, tr('Tanlangan')),
        h('button', { 'data-look': 'use', 'aria-pressed': this.lookTarget === 'use', onclick: () => { this.lookTarget = 'use'; this.renderPanel(); } }, tr('Funksiya')),
        h('button', { 'data-look': 'all', 'aria-pressed': this.lookTarget === 'all', onclick: () => { this.lookTarget = 'all'; this.renderPanel(); } }, tr('Hammasi'))),
      this.lookTarget === 'use' ? useSel : '',
      any ? h('span', { class: 't-small' }, `${list.length} ${tr('ta bino')}${this.lookTarget === 'sel' && sel ? ` · ${useDef(sel.use).name}` : ''}`) : ''));
    // 24.12: Binokordan qaytgan bino oʻz fasadi va tomida turadi, bu yerdagi tanlovlar unga taʼsir qilmaydi
    const bkSoni = list.filter(b => this.bkli(b)).length;
    if (bkSoni && this.lookTarget === 'sel' && sel) {
      body.querySelector('#facPreview')?.remove(); body.append(h('div', { class: 'col', id: 'lookBinokor', style: 'gap:8px' }, h('span', {}, tr('Bu binoning fasadi va tomi Binokorda yasalgan')),
        this.bkBor ? h('button', { class: 'btn btn-block', 'data-svc': 'bin', onclick: (e: Event) => this.openBinokor(sel.id, e.currentTarget as Element) }, h('i', { class: 'bl' }), tr('Binokorda ochish')) : '',
        h('button', { class: 'btn btn-block', id: 'lookBkOlib', onclick: () => this.run(() => this.store.dispatch({ type: 'updateBuilding', id: sel.id, patch: { bk: undefined } })) }, tr('Master reja fasadiga qaytish')))); return;
    }
    if (bkSoni) body.append(h('div', { class: 't-small', id: 'lookBkIzoh' }, tf('Binokorda yasalgan ${n} ta bino oʻz koʻrinishida qoladi', { n: bkSoni })));
    if (!any) body.append(h('div', { class: 'empty' }, h('span', {}, tf('Binolar yoʻq — ${n}-qadamda hajmlarni yarating', { n: HAJM().n })), h('button', { class: 'btn btn-sm', onclick: () => this.go(HAJM()) }, `${HAJM().n} · ${tr('Hajmlar')}`)));
    // roʻyxat: har qator — joriy qiymat, bosilsa variant plitkalari ochiladi
    type Opt = { key: string; val: string; n: string; on: boolean; g: string; gk: string | number; html?: string; dis?: boolean; hint?: string; set: () => void };
    const mk = (o: Opt) => h('button', { class: 'tile', [`data-${o.key}`]: o.val, 'aria-pressed': o.on, disabled: !!o.dis || !any, title: o.hint ? `${o.n} — ${o.hint}` : o.n, onclick: o.set, html: (o.html ?? pg(o.g, o.gk)) + `<span>${o.n}</span>` });
    const nm = <T,>(arr: { id?: T; v?: T; n: string }[], v: T | null) => v == null ? tr('aralash') : tr(arr.find(x => (x.id ?? x.v) === v)?.n ?? '—');
    const flatOnly = shape.v != null ? shape.v !== 'tekis' : list.some(b => roofShape(b.roof) !== 'tekis');
    const rows: { id: string; k: string; v: string; ic: string; opts: Opt[]; note?: string; cols: number; custom?: HTMLElement }[] = [
      { id: 'mat', k: 'Material', v: mat.v ? MATS.find(m => m.id === mat.v)!.name : tr('aralash'), ic: pg('mat', mat.top ?? 'suvoq', 28), cols: 4,
        opts: MATS.map(m => ({ key: 'mat', val: m.id, n: shyWord(tr(m.name)), hint: tr(m.hint), on: mat.v === m.id, g: 'mat', gk: m.id, set: () => apply({ mat: m.id }) })) },
      (() => {   // 07.12 (egasi): rang — materialdan alohida; boʻyaladigan materialda istalgan, tabiiyda — oʻz tonlari
        const M = MATS.find(m => m.id === (mat.top ?? 'suvoq')) ?? MATS[0], base = hexStr(M.color);
        const sw = (c: string, on: boolean, lab: string, set: () => void) => h('button', { class: 'swb', type: 'button', 'data-col': c, 'aria-pressed': on, title: lab, 'aria-label': lab, disabled: !any, onclick: set,
          style: `width:30px;height:30px;flex:none;border-radius:50%;cursor:pointer;background:${c};background-clip:content-box;${on ? 'padding:2px;border:2px solid var(--ink, #141414)' : 'padding:0;border:1px solid rgba(0,0,0,.18)'}` });
        const pick2 = h('input', { type: 'color', id: 'colPick', value: colP.top || base, 'aria-label': tr('Boshqa rang'), disabled: !any, style: 'width:28px;height:28px;flex:none;padding:0;border:0;background:none;cursor:pointer' }) as HTMLInputElement;
        pick2.onchange = () => apply({ col: pick2.value });
        const custom = h('div', { id: 'colStrip', style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center' },
          sw(base, colP.v === '', tr('Material rangi'), () => apply({ col: null })),
          ...M.pal.filter(c => c !== M.color).map(c => { const x = hexStr(c); return sw(x, colP.v === x, x.toUpperCase(), () => apply({ col: x })); }),
          ...(M.paint === 'erkin' ? [h('label', { class: 't-small', style: 'display:flex;align-items:center;gap:6px;cursor:pointer' }, pick2, tr('Boshqa rang'))] : []));
        return { id: 'col', k: 'Rang', v: colP.v == null ? tr('aralash') : colP.v ? colP.v.toUpperCase() : tr('material rangi'), ic: colIcon(colP.top || base), cols: 6, opts: [], custom,
          note: M.paint === 'erkin' ? 'Boʻyaladigan material — istalgan rang.' : 'Tabiiy material — rang oʻz tonlari ichida.' };
      })(),
      (() => {   // 08.12 (egasi: «bir binoda ikki material»): pastki qavatlar (podium) — oʻz materiali; sukutda noturar qavatlar, ular yoʻq boʻlsa 1-qavat
        const bp = pick(b => b.base?.mat ?? ''), bf = pick(b => (b.base ? b.base.f ?? 0 : -1)), on = list.some(b => b.base);
        const setBase = (m: Mat | null, f?: number) => { const l = ids(); if (!l.length) { toast(tr('Binolar yoʻq')); return; }
          this.run(() => this.store.dispatch({ type: 'styleBuildings', ids: l, base: m ? { mat: m, ...(f ? { f } : {}) } : null })); };
        const cur = (bf.v != null && bf.v > 0 ? bf.v : undefined);
        const tiles = h('div', { class: 'tiles c4' },
          h('button', { class: 'tile', 'data-base': 'yoq', 'aria-pressed': bp.v === '', disabled: !any, title: tr('Tana bilan bir xil'), onclick: () => setBase(null), html: pg('mat', mat.top ?? 'suvoq') + `<span>${tr('Tana bilan bir xil')}</span>` }),
          ...MATS.map(m => h('button', { class: 'tile', 'data-base': m.id, 'aria-pressed': bp.v === m.id, disabled: !any, title: `${tr(m.name)} — ${tr(m.hint)}`, onclick: () => setBase(m.id, cur), html: pg('mat', m.id) + `<span>${shyWord(tr(m.name))}</span>` })));
        const fl = (lab: string, f: number) => h('button', { 'data-bf': String(f), 'aria-pressed': on && bf.v === f, disabled: !on, onclick: () => { const l = list.filter(b => b.base); if (!l.length) return; this.run(() => this.store.dispatch({ type: 'styleBuildings', ids: l.map(b => b.id), base: { mat: l[0].base!.mat, ...(f ? { f } : {}) } })); } }, lab);
        const seg = h('div', { class: 'seg', role: 'group', id: 'baseFl', 'aria-label': tr('Pastki qavatlar soni') }, fl(tr('noturar qavatlar'), 0), fl('1', 1), fl('2', 2), fl('3', 3));
        const n = list.filter(b => b.base).map(b => baseFloors(b)), nTxt = n.length ? (Math.min(...n) === Math.max(...n) ? `${n[0]} ${tr('qavat')}` : `${Math.min(...n)}–${Math.max(...n)} ${tr('qavat')}`) : '';
        const custom = h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, tiles, on ? seg : '');
        return { id: 'base', k: 'Pastki qavatlar', v: bp.v == null ? tr('aralash') : bp.v === '' ? tr('tana bilan bir xil') : `${tr(MATS.find(m => m.id === bp.v)!.name)}${nTxt ? ` · ${nTxt}` : ''}`, ic: pg('mat', (bp.top || mat.top || 'suvoq') as Mat, 28), cols: 4, opts: [], custom,
          note: 'Podium — pastki qavatlar oʻz materiali bilan. Sukutda noturar qavatlar, ular yoʻq boʻlsa 1-qavat. Yongʻin tekshiruvi ikkala qismni ham tekshiradi.' };
      })(),
      (() => {   // 10.12 (egasi namunasi: pogʻona + bogʻ + toʻq penthaus): yuqori qavatlar — oʻz materiali
        const tp = pick(b => b.topMat?.mat ?? ''), tfP = pick(b => b.topMat ? b.topMat.f ?? 2 : -1), on = list.some(b => b.topMat);
        const setTop = (m: Mat | null, f?: number) => { if (!list.length) { toast(tr('Binolar yoʻq')); return; }
          this.run(() => { for (const b of list) this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { topMat: m ? { mat: m, f: f ?? b.topMat?.f ?? 2 } : undefined } }); }); };
        const tiles = h('div', { class: 'tiles c4' },
          h('button', { class: 'tile', 'data-top': 'yoq', 'aria-pressed': tp.v === '', disabled: !any, title: tr('Tana bilan bir xil'), onclick: () => setTop(null), html: pg('mat', mat.top ?? 'suvoq') + `<span>${tr('Tana bilan bir xil')}</span>` }),
          ...MATS.map(m => h('button', { class: 'tile', 'data-top': m.id, 'aria-pressed': tp.v === m.id, disabled: !any, title: `${tr(m.name)} — ${tr(m.hint)}`, onclick: () => setTop(m.id), html: pg('mat', m.id) + `<span>${shyWord(tr(m.name))}</span>` })));
        const seg = h('div', { class: 'seg', role: 'group', id: 'topFl', 'aria-label': tr('Yuqori qavatlar soni') }, ...[1, 2, 3].map(f => h('button', { 'data-tf': String(f), 'aria-pressed': on && tfP.v === f, disabled: !on, onclick: () => { const l = list.filter(b => b.topMat); this.run(() => { for (const b of l) this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { topMat: { mat: b.topMat!.mat, f } } }); }); } }, `${f} ${tr('qavat')}`)));
        const custom = h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, tiles, on ? seg : '');
        return { id: 'topMat', k: 'Yuqori qavatlar', v: tp.v == null ? tr('aralash') : tp.v === '' ? tr('tana bilan bir xil') : `${tr(MATS.find(m => m.id === tp.v)!.name)}${tfP.v && tfP.v > 0 ? ` · ${tfP.v} ${tr('qavat')}` : ''}`, ic: pg('mat', (tp.top || mat.top || 'suvoq') as Mat, 28), cols: 4, opts: [], custom,
          note: tr('Penthaus — yuqori 1–3 qavat boshqa material va katta oynalar bilan (pogʻona yoki cheginish ustida yaxshi koʻrinadi).') };
      })(),
      ...(mat.top === 'kompozit' ? [(() => {   // 07.12: kompozit panel yadrosi — yongʻin sinfi shunga bogʻliq (ShNQ 2.01.02-04, 6.191)
        const kp = list.filter(b => b.mat === 'kompozit'), cur = pick(b => b.mat === 'kompozit' ? b.acp ?? 'fr' : null), c = cur.v ?? null;
        const custom = h('div', { class: 'seg', role: 'group', id: 'acpSeg', 'aria-label': tr('Kompozit panel yadrosi') },
          ...ACP_CORES.map(x => h('button', { 'data-acp': x.id, 'aria-pressed': c === x.id, title: tr(x.note), disabled: !kp.length, onclick: () => { const l = kp.map(b => b.id); this.run(() => this.store.dispatch({ type: 'styleBuildings', ids: l, acp: x.id })); } }, tr(x.name))));
        return { id: 'acp', k: 'Kompozit panel yadrosi', v: c ? tr(ACP_CORES.find(x => x.id === c)!.name) : tr('aralash'), ic: pg('mat', 'kompozit', 28), cols: 3, opts: [], custom,
          note: 'Yongʻin sinfi yadroga bogʻliq: PE — yonuvchan, FR — kam yonuvchan (YO1), A2 — yonmaydigan. Hal qiluvchisi — sertifikat (ShNQ 2.01.02-04, 6.191-band).' };
      })()] : []),
      { id: 'win', k: 'Derazalar', v: nm(WIN_OPTS, win.v), ic: pg('win', win.top ?? 'yoq', 28), cols: 4,
        opts: WIN_OPTS.map(w => ({ key: 'win', val: w.id, n: tr(w.n), on: win.v === w.id, g: 'win', gk: w.id, set: () => apply({ win: w.id }) })) },
      { id: 'wpat', k: 'Derazalar joylashuvi', v: nm(WINPAT_OPTS, wpat.v), ic: pg('wpat', wpat.top ?? 'qator', 28), cols: 3,
        note: 'Parametrik: shaxmat, juft, ritm, tasodifiy (bino boʻyicha barqaror), gradient. Tanlansa — batafsil 3D fasad shu binolarda yoqiladi.',
        opts: WINPAT_OPTS.map(x => ({ key: 'wpat', val: x.id, n: tr(x.n), on: wpat.v === x.id, g: 'wpat', gk: x.id, set: () => apply({ winPat: x.id }) })) },
      { id: 'bal', k: 'Balkonlar', v: nm(BAL_OPTS, bal.v), ic: pg('bal', bal.top ?? 'yoq', 28), cols: 3,
        opts: BAL_OPTS.map(x => ({ key: 'bal', val: x.id, n: tr(x.n), on: bal.v === x.id, g: 'bal', gk: x.id, set: () => apply({ bal: x.id }) })) },
      { id: 'bpat', k: 'Balkonlar joylashuvi', v: nm(BALPAT_OPTS, bpat.v), ic: pg('bpat', bpat.top ?? 'har2', 28), cols: 3,
        note: bal.top === 'yoq' ? 'Avval balkon turini tanlang.' : undefined,
        opts: BALPAT_OPTS.map(x => ({ key: 'bpat', val: x.id, n: tr(x.n), on: bpat.v === x.id, g: 'bpat', gk: x.id, dis: bal.top === 'yoq', set: () => apply({ balPat: x.id }) })) },
      { id: 'roof', k: 'Tom shakli', v: nm(SHAPE_OPTS, shape.v), ic: pg('roof', shape.top ?? 'tekis', 28), cols: 4,
        opts: SHAPE_OPTS.map(x => ({ key: 'roof', val: x.id, n: tr(x.n), on: shape.v === x.id, g: 'roof', gk: x.id, set: () => apply({ roof: x.id }) })) },
      (() => {   // 10.12 (egasi namunalari: Kopengagen/Oslo frontonli qatorlar, mansarda): tom ichidagi qavatlar va tom derazalari
        const pl = list.filter(b => ['ikki', 'tort', 'mansard'].includes(shapeOf(b.roof)) && b.floors >= 3), rfP = pick(b => roofFloors(b)), ok = pl.length > 0;
        const setRf = (n: number) => { if (!ok) { toast(tr('Avval tom shaklini tanlang: ikki, toʻrt nishabli yoki mansardali')); return; }
          this.run(() => { for (const b of pl) this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { roofF: n } }); }); };
        const seg = h('div', { class: 'seg', role: 'group', id: 'roofFSeg', 'aria-label': tr('Tom ichidagi qavatlar') },
          ...[0, 1, 2].map(n => h('button', { 'data-rf': String(n), 'aria-pressed': ok && rfP.v === n, disabled: !ok, onclick: () => setRf(n) }, n ? `${n} ${tr('qavat')}` : tr('Yoʻq'))));
        const b0 = pl[0], rf0 = b0 ? roofFloors(b0) : 0;
        const deg = (() => { if (!b0 || !rf0) return 0; if (shapeOf(b0.roof) === 'mansard') return 70; const r = b0.footprint.map(fr.toLocal), xs = r.map(q => q[0]), ys = r.map(q => q[1]), w = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); return Math.round(Math.atan2(roofRise(rf0, doc.settings.floorHeight, shapeOf(b0.roof)), w / 2) * 180 / Math.PI); })();
        const dmP = pick(b => b.roofWin ?? 'oyna'), setDm = (v: 'oyna' | 'dormer') => this.run(() => { for (const b of pl) this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { roofWin: v === 'dormer' ? 'dormer' : undefined } }); });
        const dseg = h('div', { class: 'seg', role: 'group', id: 'roofWinSeg', 'aria-label': tr('Tom derazasi') },
          h('button', { 'data-rw': 'oyna', 'aria-pressed': ok && dmP.v === 'oyna', disabled: !ok || !rfP.v, onclick: () => setDm('oyna') }, tr('Tom oynasi')),
          h('button', { 'data-rw': 'dormer', 'aria-pressed': ok && dmP.v === 'dormer', disabled: !ok || !rfP.v, title: tr('Tomdan chiqib turgan deraza uychasi — xonada tik deraza va toʻliq balandlik'), onclick: () => setDm('dormer') }, tr('Dormer')));
        const ml = pl.filter(b => shapeOf(b.roof) === 'mansard'), msP = pick(b => b.mStyle ?? 'klassik'), setMs = (v: 'klassik' | 'zamonaviy') => this.run(() => { for (const b of ml) this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { mStyle: v === 'zamonaviy' ? 'zamonaviy' : undefined } }); });
        const mseg = ml.length ? h('div', { class: 'seg', role: 'group', id: 'mStyleSeg', 'aria-label': tr('Mansarda uslubi') },   // 11.12
          h('button', { 'data-ms': 'klassik', 'aria-pressed': msP.v === 'klassik', title: tr('Toʻrt tomoni tik, shifer, dormerlar'), onclick: () => setMs('klassik') }, tr('Klassik')),
          h('button', { 'data-ms': 'zamonaviy', 'aria-pressed': msP.v === 'zamonaviy', title: tr('Tik toʻq tom, tepasi tekis, uchlari gʻisht fronton; dormerlar faqat koʻcha va hovli tomonda'), onclick: () => setMs('zamonaviy') }, tr('Zamonaviy'))) : '';
        const custom = h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, seg, dseg, mseg,
          deg ? h('div', { class: 't-small', id: 'roofFDeg' }, `${tr('Nishab')} ≈ ${deg}° (${Math.round(Math.tan(deg * Math.PI / 180) * 100)} %) · ${tr('tom derazalari har tom qavatida')}`) : '');
        return { id: 'roofF', k: 'Tom ichidagi qavatlar', v: !ok ? tr('faqat qiya tomda') : rfP.v == null ? tr('aralash') : rfP.v ? `${rfP.v} ${tr('qavat')}` : tr('Yoʻq'), ic: pg('roof', shape.top === 'mansard' ? 'tort' : shape.top ?? 'ikki', 28), cols: 3, opts: [], custom,
          note: tr('Yuqori 1–2 qavat tik nishabli tom ichida (Kopengagen, Oslo frontonli qatorlari; mansarda). Qavatlar soni oʻzgarmaydi — devor pastroq, tom balandroq. ShNQ 2.03.10-24, 1-jadval: cherepitsa uchun nishab 40–50 % (22–27°) — undan tiki uchun mahkamlash alohida hisoblanadi.') };
      })(),
      (() => {   // 11.12: karniz chiqishi — qiya tomda devor va derazalarga soya, yomgʻir suvi devordan uzoqda
        const pl = list.filter(b => shapeOf(b.roof) !== 'tekis'), eP = pick(b => b.eave ?? 0), ok = pl.length > 0;
        const setE = (e: number) => { if (!ok) { toast(tr('Karniz — qiya tomda')); return; } this.run(() => { for (const b of pl) this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { eave: e || undefined } }); }); };
        const seg = h('div', { class: 'seg', role: 'group', id: 'eaveSeg', 'aria-label': tr('Karniz chiqishi') }, ...[0, 0.3, 0.6, 0.9].map(e => h('button', { 'data-eave': String(e), 'aria-pressed': ok && eP.v === e, disabled: !ok, onclick: () => setE(e) }, e ? `${fmt(e, 1)} m` : tr('Yoʻq'))));
        return { id: 'eave', k: 'Karniz chiqishi', v: !ok ? tr('faqat qiya tomda') : eP.v == null ? tr('aralash') : eP.v ? `${fmt(eP.v, 1)} m` : tr('Yoʻq'), ic: pg('roof', shape.top === 'mansard' ? 'tort' : shape.top ?? 'ikki', 28), cols: 4, opts: [], custom: h('div', {}, seg),
          note: tr('Tom devordan tashqariga chiqadi: yozda devor va yuqori qavat derazalariga soya, yomgʻir suvi devordan uzoqda tushadi. Odatda 0,5–0,8 m.') };
      })(),   // qoplama ulushlari saqlanadi (qiya tomda — faqat quyosh)
      (() => {   // 10.12 (egasi: «diagonallik — Kopengagenda koʻp»): qiya kesilgan hajm — core/slant.ts
        const cand = list.filter(b => b.floors >= 3 && !(b.gen && ['uy', 'taunhaus', 'stilobat'].includes(b.gen.kind)));
        const mm = new Set(cand.map(b => isSlant(b.slant) ? b.slant.mode : 'yoq')), mode = { v: mm.size === 1 ? [...mm][0] : null as string | null }, loTop = cand.find(b => isSlant(b.slant))?.slant?.lo;
        const setSl = (f: (b: Project['buildings'][number]) => Slant | null) => {
          if (!cand.length) { toast(tr('Qiya kesish uchun 3 qavatdan baland binolar kerak')); return; }
          // 11.12: tizmada qoʻshni seksiyalar choklarda bir balandlikda uchrashadi (tizmaPlan), qolgan rejimlarda tutash devor past tomon boʻlmaydi
          const tp = cand.some(b => f(b)?.mode === 'tizma') ? tizmaPlan(cand, fr.toLocal) : null;
          this.run(() => { for (const b of cand) { let sl = f(b); const r = b.footprint.map(fr.toLocal);
            if (sl?.mode === 'tizma' && tp) { const k = tp.get(b.id); sl = { ...sl, edge: k ?? sl.edge }; }
            this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: sl ? { slant: sl, tiers: slantTiers(r, b.floors, sl, slantCenter(doc.buildings, b, fr.toLocal), slantSharedOf(doc.buildings, b, fr.toLocal)), roof: 'tekis' } : { slant: undefined, tiers: isSlant(b.slant) ? undefined : b.tiers } }); } });
        };
        const cur = (b: Project['buildings'][number]): Slant => isSlant(b.slant) ? b.slant : { lo: Math.max(1, Math.round(b.floors * 0.4)), edge: 'hovli', mode: 'qiya' };
        const MODES = [{ id: 'yoq', n: 'Yoʻq' }, { id: 'qiya', n: 'Qiya' }, { id: 'pogona', n: 'Pogʻona' }, { id: 'tizma', n: 'Tizma' }, { id: 'siniq', n: 'Siniq' }] as const;   // Qiya — qiya tekislik, Tizma — qiya tizmali tom
        const seg = h('div', { class: 'seg', role: 'group', id: 'slantSeg', style: 'flex-wrap:wrap', 'aria-label': tr('Qiya kesish') },
          ...MODES.map(m => h('button', { 'data-slant': m.id, 'aria-pressed': mode.v === m.id, disabled: !cand.length, onclick: () => setSl(b => m.id === 'yoq' ? null : { ...cur(b), mode: m.id, ...(m.id === 'tizma' || m.id === 'siniq' ? { lo: Math.max(1, b.floors - 3), corner: undefined, ...(cur(b).mode === 'siniq' || cur(b).mode === 'tizma' ? {} : { edge: 'hovli' as const }) } : cur(b).mode === 'tizma' || cur(b).mode === 'siniq' ? { edge: 'hovli' as const } : {}) }) }, tr(m.n))));
        const on = cand.some(b => isSlant(b.slant));
        const lin = h('input', { type: 'number', class: 'input', id: 'slantLo', min: 1, max: 40, step: 1, value: loTop ?? 3, 'aria-label': tr('Past tomon, qavat'), disabled: !on, style: 'width:64px' }) as HTMLInputElement;
        lin.onchange = () => { const v = Math.round(Number(lin.value)); if (v >= 1) setSl(b => isSlant(b.slant) ? { ...b.slant, lo: Math.min(b.floors - 1, v) } : null); };
        const side = h('div', { class: 'seg', role: 'group', id: 'slantSide', 'aria-label': tr('Past tomon') },
          h('button', { 'data-side': 'hovli', 'aria-pressed': on && cand.every(b => !isSlant(b.slant) || b.slant.edge === 'hovli'), disabled: !on, title: tr('Har qanot hovli tomonda past — hovliga quyosh va osmon'), onclick: () => setSl(b => isSlant(b.slant) ? { ...b.slant, edge: 'hovli' } : null) }, tr('Hovliga')),
          h('button', { 'data-side': 'avto', 'aria-pressed': on && cand.every(b => !isSlant(b.slant) || b.slant.edge === 'avto'), disabled: !on, onclick: () => setSl(b => isSlant(b.slant) ? { ...b.slant, edge: 'avto' } : null) }, tr('Janubga')),
          h('button', { 'data-side': 'corner', 'aria-pressed': on && cand.some(b => isSlant(b.slant) && !!b.slant.corner), disabled: !on, title: tr('Ikki qoʻshni devordan pogʻona — burchakka tushib boradi (Oslo)'), onclick: () => { const c2 = !cand.some(b => isSlant(b.slant) && !!b.slant.corner); setSl(b => isSlant(b.slant) ? { ...b.slant, corner: c2 || undefined } : null); } }, tr('Burchak')),
          h('button', { 'data-side': 'next', disabled: !on, title: tr('Past tomonni keyingi devorga oʻtkazish'), onclick: () => setSl(b => { if (!isSlant(b.slant)) return null; const r = b.footprint.map(fr.toLocal); return { ...b.slant, edge: (slantEdge(r, b.slant.edge, slantCenter(doc.buildings, b, fr.toLocal)) + 1) % r.length }; }) }, '↻'));
        const gfaK = (() => { let a = 0, g = 0; for (const b of cand) { const r = b.footprint.map(fr.toLocal); a += area(r) * b.floors; g += binoMaydoni(b, r); } return a ? g / a : 1; })();
        const custom = h('div', { style: 'display:flex;flex-direction:column;gap:10px' }, seg,
          on ? h('label', { class: 't-small', style: 'display:flex;align-items:center;gap:8px' }, tr('Past tomon'), lin, h('span', {}, tr('qavat'))) : '',
          on ? side : '',
          on ? h('div', { class: 't-small', id: 'slantGfa' }, `${tr('Qavatlar maydoni')}: ${Math.round(gfaK * 100)} % ${tr('toʻliq hajmdan')}`) : '');
        return { id: 'slant', k: 'Qiya kesish', v: mode.v == null ? tr('aralash') : tr(MODES.find(m => m.id === mode.v)!.n), ic: pg('roof', 'bir', 28), cols: 3, opts: [], custom,
          note: tr('Bino tepasi past tomondan baland tomonga qavatma-qavat koʻtariladi (Kopengagen: 8 House, Nordhavn). Sukutda har qanot hovli tomonda past — janubiy qanot hovliga soya tashlamaydi, hovliga quyosh va osmon ochiladi. Pogʻonali rejimda har qavatda terrasa — foydalaniladigan tom, toʻsiq ≥ 1,2 m (ShNQ 2.03.10-24, 65-band).') };
      })(),
      (() => {   // 07.12 (T3): qoplama — tomning boʻsh qismidagi ulushlar; andoza plitkalari + aniq ulushlar
        const opts: Opt[] = COVER_PRESETS.map(x => ({ key: 'cover', val: x.id, n: tr(x.n), on: cover.v === x.id, g: 'cover', gk: x.id,
          set: () => apply(x.flat && flatOnly ? { roof: 'tekis', roofUse: x.use } : { roofUse: x.use }) }));
        const u = useTop, sl: HTMLElement[] = [];
        const slider = (k: 'pv' | 'green' | 'terr', label: string, off: boolean) => {
          const inp = h('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(u[k] * 100), id: `ru-${k}`, 'aria-label': tr(label), disabled: off || !any, style: 'flex:1;min-width:0' }) as HTMLInputElement;
          const out = h('b', { style: 'width:44px;text-align:right;font-variant-numeric:tabular-nums' }, `${Math.round(u[k] * 100)} %`);
          inp.oninput = () => { out.textContent = `${inp.value} %`; };
          inp.onchange = () => { const v = Number(inp.value) / 100, rest = (['pv', 'green', 'terr'] as const).filter(x => x !== k).reduce((t, x) => t + u[x], 0); apply({ roofUse: { pv: u.pv, green: u.green, terr: u.terr, gt: u.gt, [k]: Math.min(v, Math.max(0, 1 - rest)) } }); };
          return h('div', { style: `display:flex;align-items:center;gap:8px;${off ? 'opacity:.45' : ''}` }, h('span', { class: 't-small', style: 'width:96px' }, tr(label)), inp, out);
        };
        sl.push(slider('pv', 'Quyosh paneli', false), slider('green', 'Yashil', flatOnly), slider('terr', 'Terrasa', flatOnly));
        if (u.green > 0) sl.push(h('div', { class: 'seg', role: 'group', id: 'gtSeg', 'aria-label': tr('Yashil tom turi') },
          ...(['ekstensiv', 'intensiv'] as const).map(g => h('button', { 'data-gt': g, 'aria-pressed': u.gt === g, onclick: () => apply({ roofUse: { pv: u.pv, green: u.green, terr: u.terr, gt: g } }) }, tr(g === 'ekstensiv' ? 'Ekstensiv' : 'Intensiv')))));
        const custom = h('div', { style: 'display:flex;flex-direction:column;gap:10px' }, h('div', { class: 'tiles' }, ...opts.map(mk)), h('div', { id: 'ruSliders', style: 'display:flex;flex-direction:column;gap:6px' }, ...sl));
        return { id: 'cover', k: 'Tom qoplamasi', v: cover.v == null ? tr('aralash') : cover.v === 'boshqa' ? useShort(u, tr) : tr(COVER_PRESETS.find(x => x.id === cover.v)!.n), ic: pg('cover', cover.top && cover.top !== 'boshqa' ? cover.top : coverLook(u), 28), cols: 3, opts: [], custom,
          note: (flatOnly ? tr('Qiya tomda — faqat quyosh paneli; yashil va terrasa tanlansa tom tekis boʻladi (ShNQ 2.03.10-24, 268-band: nishab 1–5 %).') + ' ' : '') + tr('Ulushlar — tomning boʻsh qismidan (texnik ustqurmalar va chekka zonadan tashqari). SanQvaN 0102-25, 116-band: koʻp qavatli turar joyda boʻsh qismning kamida 50 % i — quyosh panellari va geliokollektorlar.') };
      })(),
      (() => {   // 07.12 (egasi: «1,2 kam, unga yana qoʻshish kerak»): parapet 0–3 m + ustidagi toʻsiq (panjara, shisha, sport toʻri)
        const pv = par.v, opts: Opt[] = PARAPET_OPTS.map(x => ({ key: 'par', val: String(x.v), n: tr(x.n), on: pv === x.v, g: 'par', gk: x.v, set: () => apply({ parapet: x.v }) }));
        const pin = h('input', { type: 'number', class: 'input', id: 'parIn', min: 0, max: 3, step: 0.1, value: par.top ?? 0, 'aria-label': tr('Parapet balandligi, m'), disabled: !any, style: 'width:72px' }) as HTMLInputElement;
        pin.onchange = () => { const v = Math.round(Number(pin.value) * 10) / 10; if (v >= 0 && v <= 3) apply({ parapet: v }); };
        const railP = pick(b => isRail(b.rail) ? b.rail.t : 'yoq'), rt = railP.top ?? 'yoq', rhTop = list.find(b => isRail(b.rail) && b.rail.t === rt)?.rail?.h ?? (rt === 'tor' ? 3 : 0.6);
        const rin = h('input', { type: 'number', class: 'input', id: 'railH', min: 0.3, max: RAIL_TYPES.find(r => r.id === rt)?.max ?? 1.5, step: 0.1, value: rhTop, 'aria-label': tr('Toʻsiq balandligi, m'), disabled: !any || rt === 'yoq', style: 'width:72px' }) as HTMLInputElement;
        rin.onchange = () => { const mx = RAIL_TYPES.find(r => r.id === rt)?.max ?? 1.5, v = Math.round(Number(rin.value) * 10) / 10; if (rt !== 'yoq' && v >= 0.3 && v <= mx) apply({ rail: { t: rt as RailType, h: v } }); };
        const seg = h('div', { class: 'seg', role: 'group', id: 'railSeg', 'aria-label': tr('Parapet ustidagi toʻsiq') },
          h('button', { 'data-rail': 'yoq', 'aria-pressed': railP.v === 'yoq', disabled: !any, onclick: () => apply({ rail: null }) }, tr('Yoʻq')),
          ...RAIL_TYPES.map(r => h('button', { 'data-rail': r.id, 'aria-pressed': railP.v === r.id, title: tr(r.name), disabled: !any, onclick: () => apply({ rail: { t: r.id, h: r.id === 'tor' ? 3 : 0.6 } }) }, tr(r.id === 'metall' ? 'Panjara' : r.id === 'shisha' ? 'Shisha' : 'Toʻr'))));
        // talab: tanlangan binolardan eng qattigʻi
        const rows6 = roofFence(this.store.doc).filter(r => list.some(b => b.id === r.id) && r.need > 0), need = Math.max(0, ...rows6.map(r => r.need));
        const hs = [...new Set(list.map(b => fenceH(b)))], short = rows6.filter(r => r.have < r.need - 1e-6), exBad = short.some(r => r.need >= 1.2), ex = list.some(b => exploited(b));
        const chip = (st: 'ok' | 'warn' | 'bad', v: string) => h('span', { class: `chip ${st}`, 'data-s': st === 'ok' ? 'pass' : st === 'warn' ? 'review' : 'fail' }, h('i'), v);
        const sum = h('div', { class: 'li', style: 'padding:6px 0 0' }, h('span', { class: 'k' }, `${tr('Jami toʻsiq')}: ${hs.length === 1 ? `${fmt(hs[0], 1)} m` : tr('aralash')}`, h('span', { class: 'sub' }, need ? `${tr('talab')} ≥ ${fmt(need, 1)} m · ${tr(ex ? 'foydalaniladigan tom — 65-band' : 'tom perimetri — 68-band')} · ShNQ 2.03.10-24` : this.normSet() === 'UA' && roofFence(this.store.doc).some(r => r.status !== 'na' && list.some(b => b.id === r.id)) ? `${tr('toʻsiq kerak, balandligi DBN da berilmagan')} (ДБН В.1.1-7:2016, п. 8.12)` : tr('talab yoʻq'))),
          need ? chip(!short.length ? 'ok' : exBad ? 'bad' : 'warn', !short.length ? tr('mos') : list.length > 1 ? `${short.length} ${tr('ta bino')}` : tr(exBad ? 'mos emas' : 'anker tizimi bilan')) : '');
        const custom = h('div', { style: 'display:flex;flex-direction:column;gap:10px' },
          h('div', { class: 'tiles c3' }, ...opts.map(mk)),
          h('label', { class: 't-small', style: 'display:flex;align-items:center;gap:8px' }, tr('Boshqa balandlik'), pin, h('span', {}, 'm')),
          h('div', { class: 't-small', style: 'font-weight:600;margin-top:2px' }, tr('Parapet ustidagi toʻsiq')), seg,
          rt !== 'yoq' ? h('label', { class: 't-small', style: 'display:flex;align-items:center;gap:8px' }, tr('Balandligi'), rin, h('span', {}, 'm')) : '', sum);
        return { id: 'par', k: 'Parapet', v: pv == null ? tr('aralash') : `${fmt(pv, 1)} m${railP.v && railP.v !== 'yoq' ? ` + ${tr(railP.v === 'tor' ? 'toʻr' : railP.v === 'shisha' ? 'shisha' : 'panjara')}` : ''}`, ic: pg('par', PARAPET_OPTS.some(x => x.v === par.top) ? par.top! : (par.top ?? 0) >= 1.2 ? 1.2 : 0.6, 28), cols: 3, opts: [], custom,
          note: tr('Sport maydonchasi boʻlsa — 4 m gacha metall toʻr (ShNQ 2.03.10-24, 7-ilova, 12-band). Toʻsiq oʻrniga anker xavfsizlik tizimiga ham yoʻl qoʻyiladi (66-band).') };
      })(),
      { id: 'shade', k: 'Quyosh himoyasi', v: nm(SHADE_OPTS, shd.v), ic: pg('shade', shd.top ?? 'yoq', 28), cols: 3,
        note: 'SanQvaN 0102-25, 16-band: yashash xonalari derazalari 90–290° ga qaratilmasligi lozim — qaragan boʻlsa himoya. Avtomatik — janubda naves, sharq va gʻarbda lamellar.',
        opts: SHADE_OPTS.map(x => ({ key: 'shade', val: x.id, n: tr(x.n), on: shd.v === x.id, g: 'shade', gk: x.id, set: () => apply({ shade: x.id }) })) },
    ];
    // 31.10 (egasi): past qavatli uylarda ayvon — old (koʻcha) yoki hovli tomonda; hovli uyda sukut — hovli tomonda
    const houses = list.filter(b => b.gen && (b.gen.kind === 'uy' || b.gen.kind === 'taunhaus'));
    if (houses.length) {
      const AYV = [{ v: 'yoq', n: 'Yoʻq' }, { v: 'old', n: 'Old tomonda' }, { v: 'hovli', n: 'Hovli tomonda' }];
      const cur = (() => { const m = new Set(houses.map(b => b.ayvon ?? (b.footprint.length >= 6 ? 'hovli' : 'yoq'))); return m.size === 1 ? [...m][0] : null; })();
      rows.push({ id: 'ayvon', k: 'Ayvon', v: cur ? tr(AYV.find(x => x.v === cur)!.n) : tr('aralash'), ic: pg('bal', 'yoq', 28), cols: 3, note: 'Past qavatli uylarda: ustunli ayvon 2,4 m (andoza) va supa. Hovli uyda sukut — hovli tomonda.',
        opts: AYV.map(x => ({ key: 'ayvon', val: x.v, n: tr(x.n), on: cur === x.v, g: 'bal', gk: 'yoq', html: `<svg class="pg" viewBox="0 0 36 36" aria-hidden="true"><path d="M6 14h24M8 14v14M28 14v14M18 14v14M5 28h26" stroke="currentColor" stroke-width="1.6" fill="none" opacity="${x.v === 'yoq' ? 0.35 : 1}"/></svg>`, set: () => { const l = ids().filter(id => houses.some(b => b.id === id)); if (l.length) this.run(() => this.store.dispatch({ type: 'styleBuildings', ids: l, ayvon: x.v as 'yoq' | 'old' | 'hovli' })); } })) });
    }
    body.append(h('div', { class: 'group', id: 'looks' }, ...rows.flatMap(r => {
      const open = this.facOpen === r.id;
      const head = h('button', { class: 'li frow', 'data-row': r.id, 'aria-expanded': open, onclick: () => { this.facOpen = open ? null : r.id; this.renderPanel(); } },
        h('span', { class: 'fic', html: r.ic }), h('span', { class: 'k' }, tr(r.k)), h('span', { class: 'v' }, r.v), svgIcon(open ? '<path d="M6 15l6-6 6 6"/>' : '<path d="M6 9l6 6 6-6"/>'));
      head.lastElementChild?.setAttribute('class', 'chev');
      return [head, open ? h('div', { class: 'frowin', id: `strip-${r.id}` }, r.custom ?? h('div', { class: r.cols === 4 ? 'tiles c4' : 'tiles' }, ...r.opts.map(mk)), r.note ? h('span', { class: 't-small' }, tr(r.note)) : '') : ''];
    })));
    // tekshiruv — oxirida bitta guruhda, har birida band
    const ws = win.top && win.top !== 'yoq' ? winDef(win.top as Win) : null;
    const dep = h('input', { type: 'number', class: 'input', min: 3, max: 9, step: 0.1, value: this.roomDepth, id: 'roomDepth', 'aria-label': tr('Xona chuqurligi, m'), style: 'width:76px' }) as HTMLInputElement;
    dep.onchange = () => { const v = Number(dep.value); if (v >= 3 && v <= 9) { this.roomDepth = v; this.renderPanel(); } };
    const chk: HTMLElement[] = [];
    const ch = (st: 'ok' | 'warn' | 'bad' | 'na', v: string) => h('span', { class: `chip ${st}`, 'data-s': st === 'ok' ? 'pass' : st === 'na' ? 'na' : st === 'warn' ? 'review' : 'fail' }, h('i'), v);
    const row = (t: string, s: string, st: 'ok' | 'warn' | 'bad' | 'na', v: string, extra?: HTMLElement) => chk.push(h('div', { class: 'li' }, h('span', { class: 'k' }, t, h('span', { class: 'sub' }, s)), extra ?? '', ch(st, v)));
    if (ws) {
      const k = MOD_W * this.roomDepth / (ws.w * MOD_W * (ws.head - ws.sill)), uaK = this.normSet() === 'UA', okK = k <= (uaK ? UA_DAYLIGHT : 10) + 1e-6;   /* 93-band: tirqish maydoni / pol maydoni 1:10 gacha */
      row(`${tr('Yorugʻlik koeffitsiyenti')} 1:${fmt(k, 1)}`, `${tr(ws.name)}: ${tr('deraza')} ${fmt(ws.w * MOD_W, 1)} × ${fmt(ws.head - ws.sill, 2)} m · ${tr('meʼyor')} ${uaK ? `≥ 1:${UA_DAYLIGHT} · ДБН В.2.2-15:2019, п. 10.4` : '1:10 gacha · 93-band'}`, okK ? 'ok' : 'bad', tr(okK ? 'mos' : 'mos emas'));
    }
    {   // 07.12: fasad qoplamasining yonuvchanligi — tanlangan binolar (ShNQ 2.01.02-04, 6.191-band)
      const fr6 = facadeFire(doc).filter(r => list.some(b => b.id === r.id)), bad = fr6.filter(r => r.status === 'fail').length, rev = fr6.filter(r => r.status === 'review').length;
      if (this.normSet() === 'UA') row(tr('Fasad yonuvchanligi'), 'ДБН В.2.6-33', 'warn', tr(NOT_DBN));
      else if (fr6.length) row(tr('Fasad yonuvchanligi'), `${tr('balandlik va funksiyaga koʻra')} · ShNQ 2.01.02-04, 6.191`, bad ? 'bad' : rev ? 'warn' : 'ok', bad ? `${bad} ${tr('ta bino mos emas')}` : rev ? tr('sertifikat bilan') : tr('mos'));
    }
    const okD = this.roomDepth <= 6 + 1e-6 && this.roomDepth <= 2 * MOD_W + 1e-6;
    row(tr('Xona chuqurligi'), `≤ 6 m va ≤ 2 × eni · ${this.normSet() === 'UA' ? 'AMALIYOT' : 'SanQvaN 0102-25, 97-band'}`, okD ? 'ok' : 'bad', tr(okD ? 'mos' : 'mos emas'), h('span', { class: 'unit', style: 'width:76px' }, dep, h('span', {}, 'm')));
    const plans = planApartments(doc);
    if (plans.length) {
      let n = 0, hot = 0, west = 0;
      plans.flatMap(floorParts).forEach(pl => { const used = new Set(pl.layout.apts.flatMap(a => a.mods)); pl.layout.mods.forEach((m, i) => { if (!used.has(i)) return; n++; if (m.az >= 90 && m.az <= 290) hot++; if (isWest(m.az)) west++; }); });
      const shaded = doc.buildings.some(b => b.shade);
      row(tr('Quyoshdan himoya kerak'), `${fmt(hot / n * 100, 0)} % ${tr('deraza 90–290° ga qaragan')} · 16-band`, hot === 0 || shaded ? 'ok' : 'warn', hot === 0 ? tr('kerak emas') : shaded ? tr('bor') : `${fmt(hot / n * 100, 0)} %`);
      if (this.normSet() === 'UZ') row(tr('Gʻarbga qaragan derazalar'), `${fmt(west / n * 100, 0)} % · ${tr('yashash xonasi qoʻyilmaydi')} · 15-band · ${fmt(n)} ${tr('modul bir qavatda')}`, west === 0 ? 'ok' : 'warn', `${fmt(west / n * 100, 0)} %`);
    }
    const DD = deriveMemo(doc), solar = DD.solarRoof, pv = DD.pv;   // 07.12 (H1): ShNQ 2.04.15-23, 93-band; tomning boʻsh qismidan
    const green = DD.greenRoof;
    const flatFallback = doc.buildings.filter(b => (b.roof === 'ikki' || b.roof === 'tort' || b.roof === 'bir') && !roofParts(b.footprint.map(fr.toLocal), b.roof)).length;
    const roofSt: HTMLElement[] = [];
    {   // 07.12 (T2): tom balansi — tanlangan binolar (tekis tom): boʻsh qism = tom − ustqurmalar − chekka zona − boshqa texnik
      const rb = deriveMemo(doc).roofBal.filter(r => list.some(b => b.id === r.bid && roofShape(b.roof) === 'tekis'));
      const S = (k: 'roof' | 'boxes' | 'edge' | 'other' | 'free') => rb.reduce((t, r) => t + r[k], 0);
      if (rb.length && S('roof') > 0) roofSt.push(h('div', { class: 'li', id: 'roofBal' }, h('span', { class: 'k' }, tr('Tomning boʻsh qismi'),
        h('span', { class: 'sub' }, `${tr('tom')} ${fmt(S('roof'))} − ${tr('ustqurmalar')} ${fmt(S('boxes'))} − ${tr('chekka zona')} ${fmt(S('edge'))} (${fmt(ROOF_EDGE, 1)} m) − ${tr('boshqa texnik')} ${fmt(S('other'))} (${fmt(ROOF_OTHER * 100)} %) m²`)),
        ch('ok', `${fmt(S('free'))} m² · ${fmt(S('free') / S('roof') * 100)} %`)));
      // 07.12 (H2): tom «byudjeti» — texnik · quyosh · yashil · terrasa · foydalanilmagan; chiziq — boʻsh qismning 50 % i (SanQvaN 0102-25, 116)
      if (rb.length && S('roof') > 0) {
        const R = S('roof'), tech = S('boxes') + S('edge') + S('other'), sh = (k: 'pv' | 'green' | 'terr') => rb.reduce((t, r) => t + r.free * roofUseOf(list.find(b => b.id === r.bid)!)[k], 0);
        const seg = [{ k: 'texnik', v: tech, c: '#b9b4ab' }, { k: 'quyosh', v: sh('pv'), c: '#2f4a6e' }, { k: 'yashil', v: sh('green'), c: '#8fbf72' }, { k: 'terrasa', v: sh('terr'), c: '#d2c4aa' }];
        const used = seg.reduce((t, x) => t + x.v, 0); seg.push({ k: 'foydalanilmagan', v: Math.max(0, R - used), c: '#ece8e0' });
        let x0 = 0; const rects = seg.map(x => { const w = x.v / R * 100, r2 = `<rect x="${x0.toFixed(2)}%" y="0" width="${w.toFixed(2)}%" height="12" fill="${x.c}"/>`; x0 += w; return r2; }).join('');
        const m50 = (tech + S('free') * 0.5) / R * 100;
        roofSt.push(h('div', { class: 'li', id: 'roofBudget', style: 'flex-direction:column;align-items:stretch;gap:6px' },
          h('span', { class: 'k' }, tr('Tom byudjeti'), h('span', { class: 'sub' }, seg.filter(x => x.v > 0.5).map(x => `${tr(x.k)} ${fmt(x.v / R * 100)} %`).join(' · '))),
          h('div', { html: `<svg viewBox="0 0 100 16" preserveAspectRatio="none" style="width:100%;height:16px;display:block" role="img" aria-label="${tr('Tom byudjeti')}"><g>${rects}</g><path d="M${m50.toFixed(2)} 0V16" stroke="#141414" stroke-width=".5" stroke-dasharray="1.5 1" vector-effect="non-scaling-stroke"/></svg>` }),
          h('span', { class: 't-small' }, `┆ ${tr('boʻsh qismning 50 % i — quyosh uchun (SanQvaN 0102-25, 116-band)')}`)));
        const gl = rb.reduce((t, r) => { const b = list.find(x => x.id === r.bid)!, u = roofUseOf(b); return t + greenLoadT(r.free * u.green, u.gt); }, 0);
        if (gl > 0) roofSt.push(h('div', { class: 'li', id: 'greenLoad' }, h('span', { class: 'k' }, tr('Yashil tom yuki'), h('span', { class: 'sub' }, `${tr('ekstensiv')} ~${GREEN_LOAD.ekstensiv} kg/m², ${tr('intensiv')} ~${GREEN_LOAD.intensiv} kg/m² (≥ 150 mm — ShNQ 2.03.10-24, 282-band) · ${tr('toʻyingan holatda, ANDOZA')}`)), ch('warn', `+${fmt(gl)} t`)));
      }
    }
    if (pv.kwp > 0) roofSt.push(h('div', { class: 'li', id: 'pvRow' }, h('span', { class: 'k' }, tr('Quyosh panellari'), h('span', { class: 'sub' }, `${fmt(solar)} m² ${tr('boʻsh qismdan')} → ${tr('panellar')} ${fmt(pv.panel)} m² (${tr('qatorlar')} ${PV2.tilt}°, ${tr('soyasiz oraliq')} ${fmt(solar > 0 ? pv.panel / solar : 0, 2)}) × ${fmt(PV2.p, 2)} kWp/m²${this.normSet() === 'UA' ? '' : ` · E ${fmt(PV2.E)} × K₀ ${fmt(k0(PV2.tilt, 0), 2)} × (1 − ${fmt(PV2.Kyoq, 3)}) · ShNQ 2.04.15-23, 93-band`}`)), ch('ok', this.normSet() === 'UA' ? `${fmt(pv.kwp)} kWp` : `${fmt(pv.kwp)} kWp · ~${fmt(pv.mwh)} MWh/${tr('yil')}`)));
    { const nd = pvNeed(doc); if (nd.length) { const ok = nd.filter(r => r.ok).length; roofSt.push(h('div', { class: 'li', id: 'pv116' }, h('span', { class: 'k' }, tr('Quyosh panellari — boʻsh qismning 50 % i'), h('span', { class: 'sub' }, `${tr('koʻp qavatli turar joy')} · SanQvaN 0102-25, 116-band`)), ch(ok === nd.length ? 'ok' : 'bad', `${ok} / ${nd.length}`))); } }
    if (green > 0) roofSt.push(h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Yashil tomlar'), h('span', { class: 'sub' }, tr('yashil maydon hisobiga alohida koʻrsatiladi'))), ch('ok', `${fmt(green)} m²`)));
    if (flatFallback > 0) roofSt.push(h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Qiya tom qurilmadi'), h('span', { class: 'sub' }, `${flatFallback} ${tr('ta murakkab shakldagi seksiyada — tekis koʻrsatiladi')}`)), ch('warn', String(flatFallback))));
    body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Tekshiruv'))), h('div', { class: 'group', id: 'facCheck' }, ...chk, roofSt.length ? h('div', { id: 'roofSt', style: 'display:contents' }, ...roofSt) : ''),
      h('details', { class: 'how' }, h('summary', {}, svgIcon(IC.info), tr('Fasad koʻrinishi haqida')), h('div', {}, tr('Fasad koʻrinishi taxminiy: bitta qavat — bitta modul qatori, pastki noturar qavatlar — vitrina. Meʼyor: SanQvaN 0102-25, 93, 97, 15, 16-bandlar.'))));
  }

  private aptMode: 'insol' | 'west' = 'insol';
  /** 3D da kvartiralar: yoʻq / turi boʻyicha / insolyatsiya boʻyicha */
  private apt3d: 'yoq' | 'tur' | 'insol' = 'tur';
  private aptFloor: number | null = null;
  /** qavat rejasi: tanlangan bino va qavat */
  private planBid: string | null = null;
  /** past qavatli uy rejalari: tur, qavat, uslub (31.10) */
  private houseType = 0; private houseFloor = 1; private houseStyle: 'milliy' | 'zamonaviy' | null = null;
  private planFloor: number | null = null;
  private planSelSeen: string | null = null;
  static readonly APT_COL: Record<number, number> = { 1: 0xf2b134, 2: 0xf08a4b, 3: 0x4fb08a, 4: 0x3f5b8a };
  /** kvartira «terisi» 3D da (turi yoki insolyatsiya natijasi boʻyicha) */
  private showAptBoxes(): void {
    this.scene.setLiteOff(this.materialKor());   // 04.11 (egasi): Fasad qadamida materiallar uzoqdan ham koʻrinsin; 23.12: «Buyruq» koʻrinishni oʻzgartirganda ham
    if (this.step.id !== 'kvartira' || this.apt3d === 'yoq') { this.scene.setAptBoxes(null); this.scene.setAptVols(null); this.scene.setAptView(null); return; }
    const doc = this.store.doc, plans = planApartments(doc), fh = doc.settings.floorHeight, st = this.apt.stats, A = this.apt;
    const idx = new Map<string, number>(); if (st) A.pts.forEach((q, i) => idx.set(`${q.sec}|${q.f}|${q.m}`, i));
    const list: { a: XY; b: XY; y0: number; y1: number; color: number; depth: number }[] = [], caps: { ring: XY[]; y: number; color: number }[] = [];
    const vols: Parameters<Scene3D['setAptVols']>[0] & object = [], view = new Map<string, { f0: number; f1: number }>();
    // 22.12: pogʻonali binoda har qavat oraligʻi — oʻz rejasi
    // 23.12 (egasi): tom ichidagi qavat hajmi tom qiyaligi bilan kesiladi; tomning oʻzi, past joy va kvartirasiz tom qavati chizilmaydi — faqat kvartiralar rangda
    const qiyaBor = doc.buildings.some(b => shapeOf(b.roof) !== 'tekis' || isSlant(b.slant)), guruh = qiyaBor ? groupRoofs(doc) : null;
    plans.forEach((p0, sec) => { const base = Math.min(...p0.ring.map(q => this.scene.H(q[0], q[1])));
      const bino = guruh ? doc.buildings.find(x => x.id === p0.bid) : undefined, tom = bino ? tomYuza(doc, bino, f => base + this.lz(p0.bid, (bino.z0 ?? 0) + f), guruh!) : null;
      const hajm = (ring: XY[], y0: number, y1: number, color: number): void => { vols.push({ bid: p0.bid, ring, y0, y1, color, ...(tom && y1 > tom.from ? { kesim: tomKesim(ring, y0, y1, tom) } : {}) }); };
      for (const pl of floorParts(p0)) {
      const P = pl.layout.plan;
      // 11-band: reja boʻlsa — bino oʻrnida kvartira hajmlari (22.12: xonalarsiz, butun kvartira bir rangda), aks holda — fasad «terisi»
      if (P) { const v = view.get(pl.bid); view.set(pl.bid, v ? { f0: Math.min(v.f0, pl.f0), f1: Math.max(v.f1, pl.f1) } : { f0: pl.f0, f1: pl.f1 }); }
      const ins = P ? P.apts.map(ra => insetRobust(ra.ring, 0.06) ?? ra.ring) : [];
      const core = P ? [...P.mop, ...P.stairs, ...P.lifts] : [];
      for (let f = pl.f0; f < pl.f1; f++) {
        const y = base + this.lz(pl.bid, pl.z0 + f), yT = base + this.lz(pl.bid, pl.z0 + f + 1);
        const U = p0.up?.find(u => u.f0 === f && u.past);
        if (P && !(U && !U.layout.apts.length)) for (const r of core) hajm(r, y + 0.12, yT - 0.12, 0xd6d2ca);
        pl.layout.apts.forEach((a, ai) => {
          let color = Editor.APT_COL[Math.min(4, a.rooms)] ?? 0x888888;
          if (this.apt3d === 'insol') {
            if (!st) color = 0xcfcac1;
            else { const ok = a.living.map(m => st.cls[idx.get(`${sec}|${f}|${m}`) ?? -1] ?? 2); const good = ok.filter(c => c === 0 || c === 1).length; color = good >= Math.min(a.living.length, a.rooms >= 4 ? 2 : 1) ? (ok.every(c => c === 0) ? 0x3fa66b : 0xb7cf4f) : 0xd9534f; }
          }
          if (P?.apts[ai]) { hajm(ins[ai], y + 0.12, y + fh - 0.12, color); return; }
          const ring = pl.layout.plan?.apts[ai]?.ring;
          if (ring) { for (const [p, q] of facadeSegs(ring, pl.ring)) list.push({ a: p, b: q, y0: y + 0.06, y1: y + fh - 0.06, color, depth: 0.25 }); caps.push({ ring, y: y + 0.08, color }); }
          else for (const m of a.mods) { const md = pl.layout.mods[m]; list.push({ a: md.a, b: md.b, y0: y + 0.06, y1: y + fh - 0.06, color, depth: pl.halfDepth }); }
        });
      }
      }
    });
    this.scene.setAptView(view.size ? view : null);
    this.scene.setAptVols(vols);
    this.scene.setAptBoxes(list, caps);
  }
  private aptDate = '03-22';
  private apt: { busy: boolean; stats: AptStats | null; plans: SecPlan[]; pts: { sec: number; f: number; m: number }[]; ms?: number; buildings?: unknown; run?: Float32Array; date?: string; prisms?: Prism[]; base?: number[] } = { busy: false, stats: null, plans: [], pts: [] };
  private aptRules: Result[] = [];

  /** V5: qavat albomi uchun derazalar insolyatsiyasi — bino, qavat (1 dan), modul → uzluksiz soat; hisob eskirgan boʻlsa null */
  private aptInsolView(): InsolView | null {
    const A = this.apt; if (!A.stats || !A.run || A.buildings !== this.store.doc.buildings) return null;
    const idx = new Map<string, number>(); A.pts.forEach((q, i) => idx.set(`${A.plans[q.sec].bid}|${q.f}|${q.m}`, i));
    const run = A.run, doc = this.store.doc, [mo, dd] = (A.date ?? this.aptDate).split('-').map(Number);
    return {
      date: A.date ?? this.aptDate, at: (bid, floor, m) => { const i = idx.get(`${bid}|${floor - 1}|${m}`); return i == null ? null : run[i]; },
      // V5 real dogʻ: tanlangan soatda quyosh holati va derazaga tushishi (atrof binolari soyasi bilan)
      sun: (hour, date) => { const [m2, d2] = date ? date.split('-').map(Number) : [mo, dd]; const s = sunPosition(localToUtcAt(2026, m2, d2, hour, doc.origin[1], doc.origin[0]), doc.origin[1], doc.origin[0]); return s.alt > 3 ? s : null; },
      lit: (bid, floor, ms, st) => {
        const si = A.plans.findIndex(p => p.bid === bid), pl = A.plans[si]; if (!pl || !A.prisms || !A.base) return ms.map(() => false);
        const md = atFloor(pl, floor).layout.mods, P = ms.map(m => md[m].p), Z = ms.map(() => A.base![si] + this.lz(pl.bid, pl.z0 + floor - 1) + 1.2), AZ = ms.map(m => md[m].az);
        const r = windowSun(P, Z, AZ, A.prisms, [{ alt: st.alt, az: st.az, dt: 1 }]);
        return ms.map((_, i) => r.total[i] > 0);
      },
    };
  }
  private clearApt(): void { this.apt = { busy: false, stats: null, plans: [], pts: [] }; this.aptRules = []; this.scene.setFacadeMarks(null); }

  private async runApts(): Promise<void> {
    track('mr/calc/flats');
    const doc = this.store.doc;
    const plans = planApartments(doc); if (!plans.length) { toast('Turar joy seksiyalari yoʻq'); return; }
    if (!await useHeavy('flats')) return;   // haftalik sinov yoki tanga
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    plans.forEach(p => p.ring.forEach(q => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }));
    const prisms = this.aroundPrisms(x0, y0, x1, y1, 350);
    const pts = windowPoints(plans), base = plans.map(p => Math.min(...p.ring.map(q => this.scene.H(q[0], q[1]))));
    const mdOf = (q: { sec: number; f: number; m: number }) => atFloor(plans[q.sec], q.f + 1).layout.mods[q.m], P = pts.map(q => mdOf(q).p), Z = pts.map(q => base[q.sec] + this.lz(plans[q.sec].bid, plans[q.sec].z0 + q.f) + 1.2), A = pts.map(q => mdOf(q).az);
    const [m, d] = this.aptDate.split('-').map(Number), steps = daySteps(2026, m, d, doc.origin[1], doc.origin[0], 10, 3);
    this.apt = { busy: true, stats: null, plans, pts }; this.renderPanel();
    const t0 = performance.now(); let res: { run: Float32Array; total: Float32Array };
    try {
      const w = new Worker(new URL('../workers/apt.worker.ts', import.meta.url), { type: 'module' });
      res = await new Promise((ok, no) => { w.onmessage = e => { ok(e.data); w.terminate(); }; w.onerror = e => { no(e); w.terminate(); }; w.postMessage({ id: 1, pts: P, z: Z, az: A, prisms, steps }); });
    } catch { res = windowSun(P, Z, A, prisms, steps); }
    if (this.store.doc.buildings !== doc.buildings) { this.apt.busy = false; this.renderPanel(); return; }
    const ua = this.normSet() === 'UA', norm = ua ? { need: UA_INSOL, ua } : { need: 2.0 }, stats = evaluateApts(plans, pts, res.run, res.total, norm);
    this.apt = { busy: false, stats, plans, pts, ms: performance.now() - t0, buildings: doc.buildings, run: res.run, date: this.aptDate, prisms, base };
    const pct = (a: number) => stats.apts ? a / stats.apts * 100 : 0;
    const src = { doc: 'SanQvaN 0102-25', edition: '2025', verified: true };
    this.aptRules = ua ? [
      { id: 'ua-insol-apt', title: 'Kvartiralar insolyatsiyasi (derazalar)', source: { doc: 'ДБН В.2.2-15:2019', edition: 'Зм. 1', clause: 'п. 10.2', verified: false },
        status: stats.insolOk === stats.apts ? 'pass' : 'review', value: pct(stats.insolOk), unit: '% kvartira', limit: '100',
        note: tf('${a} / ${b} kvartirada yetarli emas. 1–3 xonalida ≥ 1 xona, 4–5 xonalida ≥ 2 xona; 2,5 soat — avvalgi sanitariya qoidasidan, amaldagi matnda tasdiqlanmagan.', { a: fmt(stats.apts - stats.insolOk), b: fmt(stats.apts) }) },
    ] : [
      { id: 'insol-apartments', title: 'Kvartiralar insolyatsiyasi (derazalar)', source: { ...src, clause: '94, 95-bandlar' },
        status: stats.insolOk === stats.apts ? 'pass' : 'fail', value: pct(stats.insolOk), unit: '% kvartira', limit: '100',
        note: `${fmt(stats.apts - stats.insolOk)} / ${fmt(stats.apts)} kvartira talabga javob bermaydi (${this.aptDate === '03-22' ? '22 mart' : '22 sentabr'}, xonada uzluksiz ${fmt(norm.need, 1)} soat; 1–3 xonalida ≥ 1 xona, 4–5 xonalida ≥ 2 xona). Kvartiralar sxemasi fasad modullari boʻyicha.` },
      { id: 'west-apartments', title: 'Yashash xonalari gʻarbga (kvartira boʻyicha)', source: { ...src, clause: '15-band, 1-xatboshi' },
        status: stats.westOk === stats.apts ? 'pass' : 'fail', value: pct(stats.westOk), unit: '% kvartira', limit: '100',
        note: `${fmt(stats.apts - stats.westOk)} kvartirada gʻarbga (200–290°) qaragan yashash xonasi derazasi bor — yoʻl qoʻyilmaydi (istisnosiz).` },
      { id: 'se-apartments', title: 'Yashash xonalari janub, janubi-sharq, sharqqa (kvartira boʻyicha)', source: { ...src, clause: '15-band, 2-xatboshi' },
        status: stats.seOk === stats.apts ? 'pass' : 'fail', value: pct(stats.seOk), unit: '% kvartira', limit: '100',
        note: `${fmt(stats.apts - stats.seOk)} kvartirada talab bajarilmagan (2 xonalida ≥ 1 xona, 3 xonalida ≥ 2 xona janub / janubi-sharq / sharqqa — 67,5–200°; 1 va 4–5 xonali uchun meʼyorda aytilmagan).` },
    ];
    this.showApts(); this.renderPanel(); this.renderKpi();
  }

  private showApts(): void {
    const A = this.apt, st = A.stats; if (!st) { this.scene.setFacadeMarks(null); return; }
    const fh = this.store.doc.settings.floorHeight, base = A.plans.map(p => Math.min(...p.ring.map(q => this.scene.H(q[0], q[1]))));
    const list = A.pts.map((q, i) => {
      const pl = A.plans[q.sec], md = atFloor(pl, q.f + 1).layout.mods[q.m], c = st.cls[i], y = base[q.sec] + this.lz(pl.bid, pl.z0 + q.f);
      const color = c === 3 ? 0xd6d2c8 : this.aptMode === 'insol' ? [0x3fa66b, 0xb7cf4f, 0xd9534f][c] : st.west[i] === 1 ? 0xd9534f : st.west[i] === 2 ? 0xf29a4a : 0x3fa66b;
      return { a: md.a, b: md.b, y0: y + 0.8, y1: y + fh - 0.6, color };
    });
    this.scene.setFacadeMarks(list);
  }

  /**
   * Past qavatli uylar rejalari (31.10): loyihadagi uy turlari (oʻlchami va turi boʻyicha), 1-, 2- (3-) qavat rejasi; hovli — milliy yoki
   * zamonaviy uslub. Qoidalar: core/lowplan (T-03, T-04, H-01 … H-11).
   */
  private housePanel(body: HTMLElement, big = false): void {
    const doc = this.store.doc, fr = frame(doc.origin);
    const lows = doc.buildings.filter(b => b.gen?.plot);
    if (!lows.length) return;
    type Ty = { key: string; name: string; b: typeof lows[number]; n: number; ring: XY[]; plot: XY[]; party: 0 | 1 };
    const types: Ty[] = [];
    for (const b of lows) {
      const ring = b.footprint.map(fr.toLocal), plot = b.gen!.plot!.map(fr.toLocal), L01 = Math.hypot(ring[1][0] - ring[0][0], ring[1][1] - ring[0][1]), L12 = Math.hypot(ring[2][0] - ring[1][0], ring[2][1] - ring[1][1]);
      const party = partySide(ring, plot), kind = ring.length === 6 ? 'Hovli uy' : b.gen!.kind === 'taunhaus' ? 'Bloklangan uy' : ring.length === 4 && plot.some(q => Math.hypot(q[0] - ring[0][0], q[1] - ring[0][1]) < 0.2 || Math.hypot(q[0] - ring[1][0], q[1] - ring[1][1]) < 0.2) ? 'Juft uy' : 'Yakka uy';
      const key = `${kind}|${L01.toFixed(0)}|${L12.toFixed(0)}|${b.floors}`, t = types.find(x => x.key === key);
      if (t) t.n++; else types.push({ key, name: kind, b, n: 1, ring, plot, party });
    }
    // sahnada tanlangan uy (31.10, egasi: qaysi bino ushlansa oʻshaning rejasi) — boʻlmasa tanlangan tur vakili
    const selB = lows.find(b => b.id === this.sel);
    let ti = Math.min(this.houseType, types.length - 1);
    if (selB) { const k = types.findIndex(t => t.b.id === selB.id || (() => { const r = selB.footprint.map(fr.toLocal), L01 = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]), L12 = Math.hypot(r[2][0] - r[1][0], r[2][1] - r[1][1]); return t.key.endsWith(`|${L01.toFixed(0)}|${L12.toFixed(0)}|${selB.floors}`); })()); if (k >= 0) { ti = k; this.houseType = k; } }
    const T = types[ti], hb = selB ?? T.b, ring0 = hb.footprint.map(fr.toLocal), plot0 = hb.gen!.plot!.map(fr.toLocal);
    const T0 = { ...T, b: hb, ring: ring0, plot: plot0 }, hov = T0.ring.length === 6, fls = hov ? 1 : T0.b.floors;
    const fl = Math.max(1, Math.min(fls, this.houseFloor)), style = hov ? this.houseStyle ?? 'milliy' : 'zamonaviy', ed = hb.house ?? {};
    const P = housePlan(T0.ring, fls, fl, { style, plot: T0.plot, north: [0, 1], edit: ed });
    const head: (HTMLElement | string)[] = [h('div', { class: 'glabel' }, h('span', {}, tr('Uy rejalari')), h('span', {}, `${fmt(lows.length)} ${tr('uy')}`)),
      h('div', { class: 'row', role: 'group', id: 'houseType', 'aria-label': tr('Uy turi'), style: 'flex-wrap:wrap;gap:6px' }, ...types.map((t, i) => { const [, w, d] = t.key.split('|'); return h('button', { class: 'btn btn-sm', 'aria-pressed': i === ti, 'data-ht': i, title: tr(t.name), onclick: () => { this.houseType = i; this.sel = t.b.id; this.scene.select(t.b.id); this.renderPanel(); } }, `${w} × ${d} m · ${t.b.floors} ${tr('qavat')} · ×${t.n}`); })),
      h('b', { style: 'font-size:13px' }, tr(T0.name)), selB ? h('span', { class: 't-small', id: 'houseSelNote' }, tr('Sahnada tanlangan uy')) : ''];
    if (!P) { body.append(...head, h('div', { class: 'note' }, tr('Bu uy shakli uchun reja hali yoʻq — oʻlchami juda kichik.'))); return; }
    const title = `${tr(T0.name)} · ${tf('${n}-qavat', { n: fl })}${hov ? ` · ${tr(style === 'milliy' ? 'milliy uslub' : 'zamonaviy uslub')}` : ''}`;
    const svg = () => housePlanSvg(P, T0.ring, T0.plot, { scale: 100, title, north: [0, 1], label: tr, joint: !!hb.joint }).svg;
    const ctl: (HTMLElement | string)[] = [
      fls > 1 ? h('div', { class: 'seg sm', role: 'group', id: 'houseFloor' }, ...Array.from({ length: fls }, (_, i) => h('button', { 'aria-pressed': fl === i + 1, 'data-hf': i + 1, onclick: () => { this.houseFloor = i + 1; this.renderPanel(); } }, tf('${n}-qavat', { n: i + 1 })))) : '',
      hov ? h('div', { class: 'seg sm', role: 'group', id: 'houseStyle' }, ...([['milliy', 'Milliy uslub'], ['zamonaviy', 'Zamonaviy']] as const).map(([k, t]) => h('button', { 'aria-pressed': style === k, 'data-hs': k, onclick: () => { this.houseStyle = k; this.renderPanel(); } }, tr(t)))) : '',
      !hov ? (() => {
        // tahrir (31.10): koʻzgu, mehmonxona chuqurligi, xonalar bir yoki ikki qatorda; shu uyga yoki shu turdagi hammasiga
        const W = Math.min(...[0, 1].map(i => Math.hypot(ring0[i + 1][0] - ring0[i][0], ring0[i + 1][1] - ring0[i][1]))), set = (patch: Partial<typeof ed>, all = false) => {
          const nx = { ...ed, ...patch }; (Object.keys(nx) as (keyof typeof nx)[]).forEach(k => nx[k] === undefined && delete nx[k]);
          const ids = all ? lows.filter(b => { const r = b.footprint.map(fr.toLocal); return b.floors === hb.floors && Math.abs(Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]) - Math.hypot(ring0[1][0] - ring0[0][0], ring0[1][1] - ring0[0][1])) < 0.5; }).map(b => b.id) : [hb.id];
          this.run(() => { for (const id of ids) this.store.dispatch({ type: 'updateBuilding', id, patch: { house: Object.keys(nx).length ? nx : undefined } }); });
        };
        return h('div', { class: 'group', id: 'houseEdit' },
          h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Koʻzgu'), h('span', { class: 'sub' }, tr('zina va kirish qarama-qarshi devorga'))), sw({ id: 'houseMirror', label: tr('Koʻzgu'), on: !!ed.mirror, onchange: v => set({ mirror: v || undefined }) })),
          fl === 1 ? h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Mehmonxona chuqurligi'), h('span', { class: 'sub' }, tr('qolgani — oshxona-ovqatlanish'))), stepper({ id: 'houseM', label: tr('Mehmonxona chuqurligi'), min: 3.6, max: 8, step: 0.3, unit: 'm', value: ed.m ?? 4.8, onchange: v => set({ m: v }) })) : '',
          W > 7.8 ? h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Xonalar')), h('div', { class: 'seg sm', id: 'houseTwo', role: 'group' }, ...([[true, 'Ikki qator'], [false, 'Bir qator']] as const).map(([v, t]) => h('button', { 'aria-pressed': (ed.two ?? true) === v, 'data-two': String(v), onclick: () => set({ two: v ? undefined : false }) }, tr(t))))) : '',
          h('div', { class: 'li', style: 'gap:6px' }, h('button', { class: 'btn btn-sm', id: 'houseAll', onclick: () => set({}, true) }, tr('Shu turdagi hammasiga')), Object.keys(ed).length ? h('button', { class: 'btn btn-sm btn-ghost', id: 'houseReset', onclick: () => this.run(() => this.store.dispatch({ type: 'updateBuilding', id: hb.id, patch: { house: undefined } })) }, tr('Asl holat')) : ''));
      })() : ''];
    const notes = h('div', { class: 'col', id: 'houseNotes', style: 'gap:4px' }, ...P.notes.map(n => h('span', { class: 't-small' }, tr(n))));
    const dl = h('button', { class: 'btn btn-sm', id: big ? 'houseSvgBig' : 'houseSvg', onclick: () => download(`${safe(doc.name)}_uy${ti + 1}_q${fl}.svg`, svg(), 'image/svg+xml') }, ...icl(DL, 'SVG'));
    const planHtml = svg().replace(/width="[^"]*mm" height="[^"]*mm"/, 'width="100%" height="100%"');
    if (big) {
      // katta oyna (1.11): chapda reja, oʻngda tur, qavat, uslub va tahrir — xuddi albomdagidek
      body.append(h('div', { class: 'hbig-grid' },
        h('div', { class: 'planbox hbig-plan', id: 'houseBigBox', html: planHtml }),
        h('div', { class: 'col hbig-side' }, ...head, ...ctl, notes, dl)));
      return;
    }
    const open = () => { this.houseBig = true; this.renderPanel(); };
    body.append(...head, ...ctl,
      h('div', { class: 'planbox', id: 'houseBox', role: 'button', tabindex: 0, title: tr('Katta oynada tahrirlash'), style: 'cursor:zoom-in', onclick: open, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }, html: planHtml.replace('height="100%"', '') }),
      notes,
      h('div', { class: 'row', style: 'gap:6px' }, h('button', { class: 'btn btn-primary', style: 'flex:1', id: 'houseOpen', onclick: open }, tr('Katta oynada tahrirlash')), dl));
    this.houseBigOverlay();
  }

  /** Uy rejasining katta oynasi (1.11): panel qayta chizilganda u ham yangilanadi; Esc yoki ✕ — yopish */
  private houseBig = false; private houseEsc: ((e: KeyboardEvent) => void) | null = null;
  private houseBigOverlay(): void {
    document.getElementById('houseAlb')?.remove();
    if (this.houseEsc) { document.removeEventListener('keydown', this.houseEsc); this.houseEsc = null; }
    if (!this.houseBig) return;
    injectChzCss();
    const close = () => { this.houseBig = false; this.houseBigOverlay(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    this.houseEsc = esc;
    const inner = h('div', { class: 'hbig-body' });
    const back = h('div', { class: 'chzs-back', id: 'houseAlb', onclick: (e: MouseEvent) => { if (e.target === back) close(); } },
      h('div', { class: 'chzs hbig', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr('Uy rejasi') },
        h('div', { class: 'row', style: 'align-items:center;gap:8px' }, h('h2', { style: 'flex:1;margin:0' }, tr('Uy rejasi')),
          h('button', { class: 'btn icon-btn btn-sm', id: 'houseBigClose', 'aria-label': tr('Yopish'), onclick: close }, svgIcon('<path d="M6 6l12 12M18 6L6 18"/>'))),
        inner));
    this.housePanel(inner, true);
    document.addEventListener('keydown', esc);
    document.body.append(back);
  }

  private kvartiraPanel(body: HTMLElement): void {
    const doc = this.store.doc, mix = doc.settings.aptMix, plans = planApartments(doc), sm = aptSummary(plans), perFloor = sm.total;
    // faqat past qavatli uylar — kvartira miksi kerak emas, darhol uy rejalari
    if (!plans.length && doc.buildings.some(b => b.gen?.plot)) { this.housePanel(body); return; }
    // sahnada past qavatli uy tanlangan — avval uning rejasi (kvartira seksiyasiga oʻtib ketmasin)
    const houseFirst = doc.buildings.some(b => b.id === this.sel && b.gen?.plot);
    // genplan (1.11): seksiyalar va uylar birga — uy bosilsa uy rejasi, seksiya bosilsa kvartira rejasi
    const frG = frame(doc.origin), houses = doc.buildings.filter(b => b.gen?.plot).map(b => ({ bid: b.id, ring: b.footprint.map(frG.toLocal), name: tr('Uy') }));
    const secName = (pl: SecPlan, i: number) => `${i + 1}-bino · ${useDef(doc.buildings.find(x => x.id === pl.bid)?.use ?? 'turar').name}`;
    const pickAny = (b: string) => { if (houses.some(q => q.bid === b)) { this.sel = b; this.scene.select(b); } else { this.houseBig = false; this.planBid = b; this.planFloor = null; this.sel = b; this.planSelSeen = b; this.scene.select(b); } this.renderPanel(); };
    if (houseFirst) {
      // uy tanlangan — faqat uy rejasi (kvartira rejalari va miksi chiqmaydi); seksiyaga qaytish — genplandan
      body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Bino')), h('span', {}, tr('genplanda yoki xaritada bosing'))),
        h('div', { class: 'gpbox', id: 'planGp' }, genplanSvg(plans, this.sel!, secName, pickAny, houses)));
      this.housePanel(body);
      return;
    }
    const sum = mix.reduce((a, b) => a + b, 0) || 1, hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
    const sw0 = (c: number) => h('i', { style: `width:10px;height:10px;border-radius:3px;flex:none;background:${hex(c)}` });
    // miks: siljitgichlar (maqsad) va natija (amalda)
    const rows = mix.map((v, i) => {
      const t = h('span', { class: 'v', style: 'width:40px;text-align:right' }, `${Math.round(v / sum * 100)} %`);
      const r = range({ min: 0, max: 100, step: 5, value: v, 'data-mix': i + 1, 'aria-label': `${i + 1} ${tr('xonali')}, %`, oninput: x => { t.textContent = `${x} %`; },
        onchange: x => { const nv = [...mix] as typeof mix; nv[i] = Math.max(0, x || 0); this.run(() => this.store.dispatch({ type: 'setSettings', patch: { aptMix: nv } })); } });
      const got = sm.byK[i];
      return h('div', { class: 'li', style: 'flex-wrap:wrap' }, sw0(Editor.APT_COL[i + 1]), h('span', { style: 'width:62px;flex:none' }, `${i + 1} ${tr('xonali')}`), h('div', { style: 'flex:1;min-width:0' }, r), t,
        h('span', { class: 't-small', style: 'width:100%;padding-left:20px' }, got.n ? `${fmt(got.n)} · ${fmt(got.share * 100, 0)} % · ~${fmt(got.area, 0)} m²` : '—'));
    });
    const size = doc.settings.aptSize ?? 'M';
    body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Kvartira miksi')), h('span', {}, tr('maqsad → natija'))),
      h('div', { class: 'group', id: 'mixRow' }, ...rows),
      // 04.11 (Murad Buildings sinovi, 7-band): natija maqsaddan > 5 punkt farq qilsa — sababi (miks loyiha boʻyicha tuzatilgandan keyin ham)
      (() => { const tot = sm.total; if (!tot) return ''; const big = sm.byK.map((e, i) => ({ k: i + 1, d: e.share - mix[i] / sum })).filter(x => Math.abs(x.d) > 0.05); if (!big.length) return '';
        const few = big.filter(x => x.d < 0).map(x => `${x.k} ${tr('xonali')} ${fmt(x.d * 100, 0)} %`), many = big.filter(x => x.d > 0).map(x => `${x.k} ${tr('xonali')} +${fmt(x.d * 100, 0)} %`);
        return h('div', { class: 'note warn', id: 'mixWhy' }, h('b', {}, [...few, ...many].join(' · ')), h('div', {}, tr('Miks loyiha boʻyicha tuzatildi, lekin seksiya shakli cheklaydi: burchak, torets va kalta seksiyalarda faqat kichik kvartiralar sigʻadi; katta kvartiraga kamida 3–4 modul (≈ 10–13 m) fasad va 2 tomonlama yoritish kerak. Yaqinlashtirish uchun: «Hajmlar» da seksiya uzunligini oshiring yoki burchak seksiyalarini kamaytiring; kvartira oʻlchami L.'))); })(),
      // 04.11 (egasi: interfeysni soddalashtirish, A): ekranda — miks va reja; izoh, kvartira oʻlchami va studiya — «Qoʻshimcha» ichida (hech biri olib tashlanmagan)
      h('details', { class: 'gen-more', id: 'aptMore' }, h('summary', {}, h('span', { style: 'white-space:nowrap' }, tf('Qoʻshimcha · ${n}', { n: 2 })),
        h('span', { class: 't-small', style: 'margin-left:8px' }, `${tr('Kvartira oʻlchami')} ${size}${doc.settings.studio1 ? ` · ${tr('studiya')}` : ''}`)),
      h('span', { class: 't-small' }, tr('Natija: soni · ulushi · oʻrtacha netto m². Ulushlar nisbat sifatida olinadi (yigʻindi 100 % boʻlishi shart emas). Maydon — rejadagi kvartira maydoni × 0,85 (devorlar), balkonsiz.')),
      h('div', { class: 'glabel' }, h('span', {}, tr('Kvartira oʻlchami'))),
      h('div', { class: 'seg', role: 'group', id: 'aptSize' }, ...APT_SIZES.map(x => h('button', { 'aria-pressed': size === x.id, 'data-size': x.id, title: x.note, onclick: () => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { aptSize: x.id as AptSize } })) }, x.name))),
      h('div', { class: 'opts' }, ...APT_SIZES.map((x, i) => [i ? ' · ' : '', h('b', {}, `${x.name}:`), ` ${x.note}`]).flat()),
      // 04.11 (egasi): 1 xonali uchun studiya formati
      h('div', { class: 'group', id: 'studioRow' }, h('div', { class: 'li' },
        h('span', { class: 'k' }, tr('1 xonali — studiya'), h('span', { class: 'sub' }, tr(this.normSet() === 'UA' ? 'Oshxona umumiy xonada (oshxona qatori, elektr plita), alohida oshxona yoʻq (ДБН В.2.2-15:2019, 5.19); sigʻmasa — oddiy reja.' : 'Oshxona umumiy xonada (oshxona qatori), alohida oshxona yoʻq. Xona eni ≥ 3 m (ShNQ 2.08.01-24, 36-band), chuqurligi ≤ 6 m (SanQvaN 0102-25, 97-band); sigʻmasa — oddiy reja.'))),
        sw({ id: 'studio1', label: tr('1 xonali — studiya'), on: doc.settings.studio1 === true, onchange: v => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { studio1: v } })) })))));
    this.housePanel(body);
    // 23.12 (egasi): 12 × 12 m li minora kvartirasiz qoladi — sababi aytilsin
    { const homes = homeIds(doc), fr = frame(doc.origin), few = tooSmall(doc).filter(b => !homes.has(b.id)), dim = (b: Project['buildings'][number]) => { const o = obb2(b.footprint.map(fr.toLocal)); return `${fmt(o.L, 1)} × ${fmt(o.S, 1)} m`; };
      if (few.length) body.append(h('div', { class: 'note warn', id: 'aptFew' }, tf('Xonadon joylanmagan binolar: ${n} ta (${s}). Liftli seksiyaning qavatida kamida 3 ta xonadon boʻlishi kerak, bu binolarga sigʻmaydi. Qavatni kattalashtiring, masalan, 14 × 14 m.', { n: fmt(few.length), s: [...new Set(few.map(dim))].slice(0, 3).join(', ') }))); }
    if (!plans.length) {
      if (doc.buildings.some(b => b.gen?.plot)) return;
      body.append(h('div', { class: 'empty' }, svgIcon('<path d="M4 4h16v16H4zM4 11h8V4M12 15h8M16 15v5"/>'), h('span', {}, tr('Turar joy seksiyalari yoʻq. «Hajmlar» qadamida generatsiya qiling (yakka uylar va taunhauslar kvartirali emas).')),
        h('button', { class: 'btn btn-sm', onclick: () => this.go(STEPS.find(x => x.id === 'hajm')!) }, `6 · ${tr('Hajmlar')}`)));
      return;
    }
    body.append(h('div', { class: 'group', id: 'aptPlan' }, h('div', { class: 'li' },
      h('span', { class: 'k' }, h('b', {}, `${fmt(perFloor)} ${tr('kvartira')}`), ` · ${fmt(plans.length)} ${tr('seksiya')}`,
        h('span', { class: 'sub' }, (this.normSet() === 'UZ' ? tf('Reja qoidadan: seksiya → hovlidan kirish → zina-lift → qisqa koridor → har kvartiraga eshik, fasadga deraza (modul ${fmt(MOD_W, 1)} m), qorongʻi kvartira yoʻq. Maydon oʻlchami ${size}. Shu son reyestrdagi avtoturargoh talabiga (Toshkentda 10 kvartiraga 7 joy) ham olinadi.', { 'fmt(MOD_W, 1)': fmt(MOD_W, 1), size }) : tf('Reja qoidadan: seksiya → hovlidan kirish → zina-lift → qisqa koridor → har kvartiraga eshik, fasadga deraza (modul ${fmt(MOD_W, 1)} m), qorongʻi kvartira yoʻq. Maydon oʻlchami ${size}. Shu son avtoturargoh hisobiga ham olinadi.', { 'fmt(MOD_W, 1)': fmt(MOD_W, 1), size })))),
      sm.forced ? h('span', { class: 'chip warn', 'data-s': 'review' }, `${fmt(sm.forced)} ${tr('miksdan tashqari')}`) : '')));
    // 22.12: pogʻonali bino — xonadon joylashmagan qavatlar jim qolmasin (juda tor yoki zina-lift shu qavat konturidan tashqarida)
    const noApt = plans.flatMap((p, i) => (p.up ?? []).filter(u => !u.layout.apts.length || u.note.core).map(u => ({ b: i + 1, f: u.f1 - u.f0 > 1 ? `${u.f0 + 1}–${u.f1}` : `${u.f1}`, core: !!u.note.core, part: u.layout.apts.length > 0 })));
    if (noApt.length) body.append(h('div', { class: 'note warn', id: 'aptNoFit' }, ...noApt.map(q => h('div', {}, q.part
      ? tf('${b}-bino, ${f}-qavat: bir seksiyaning zina va lifti bu qavat konturiga sigʻmadi, oʻsha qismga xonadon joylashmadi.', { b: q.b, f: q.f }) : q.core
      ? tf('${b}-bino, ${f}-qavat: zina va lift bu qavat konturiga sigʻmadi, xonadon joylashmadi. Torayishni kamaytiring yoki boshqa tomondan toraytiring.', { b: q.b, f: q.f })
      : tf('${b}-bino, ${f}-qavat: qavat juda tor, xonadon sigʻmadi.', { b: q.b, f: q.f })))));
    // 23.12 (egasi): qiya tom ichidagi qavatda shifti past burchaklar kvartira maydoniga kirmaydi
    const past = plans.flatMap((p, i) => (p.up ?? []).filter(u => u.past).map(u => tf('${b}-bino, ${f}-qavat: ${n} m² kvartiraga yaroqli, ${m} m² tom ostidagi past joy', { b: i + 1, f: u.f0 + 1, n: fmt(u.layout.apts.length ? u.layout.plan!.apts.reduce((t, a) => t + area(a.ring), 0) : 0), m: fmt(u.past!.m2) })));
    if (past.length) body.append(h('div', { class: 'note', id: 'aptPast' }, [tr('Tom ichidagi qavatlar: shifti 1,6 m dan past joy kvartira maydoniga kirmaydi (ShNQ 2.08.01-24, 1-ilova).'), ...past.slice(0, 6).map(t => `${t}.`), ...(past.length > 6 ? [tf('va yana ${n} ta qavat', { n: past.length - 6 })] : [])].join(' ')));
    body.append(...this.endNotes(plans));
    // blok → qavat → reja (dizayn: «Kvartiralar A»): genplanda bino, qavat ‹ › , reja eskizi; «Albomda ochish» — toʻliq ekran, tahrir
    let insolAlbum: (() => void) | null = null;
    { if (this.sel && this.sel !== this.planSelSeen && plans.some(p => p.bid === this.sel)) { this.planBid = this.sel; this.planFloor = null; } this.planSelSeen = this.sel;
      const sel = plans.find(p => p.bid === this.planBid) ?? plans[0], si = plans.indexOf(sel);
      this.planBid = sel.bid;
      const groups = floorGroups(sel), typ = groups.find(g => g.type === 'typical')?.from ?? 1, fl0 = Math.max(1, Math.min(sel.f1, this.planFloor ?? typ)), ft = floorTypeOf(sel, fl0);
      const name = (pl: SecPlan, i: number) => `${i + 1}-bino · ${useDef(doc.buildings.find(x => x.id === pl.bid)?.use ?? 'turar').name}`;
      const optOf = (pl: SecPlan) => { const bb = doc.buildings.find(x => x.id === pl.bid); return { tr, axCyr: getLang() === 'ru', fh: doc.settings.floorHeight, fh1: bb ? bLevels(doc.settings, bb).fh1 : undefined, ant: bb && hasAntresol(doc.settings, bb) ? area(bb.footprint.map(frame(doc.origin).toLocal)) * ANTRESOL_SHARE : undefined, bal: bb?.bal ?? null }; };
      const res = floorPlanSvg(sel, { scale: 200, lab: 0.85, dims: false, title: name(sel, si), floor: fl0, ...optOf(sel) });
      const setF = (f: number) => { this.planFloor = Math.max(1, Math.min(sel.f1, f)); this.renderPanel(); };
      // 23.12: albom rejani hujjatdan oladi va hujjatga yozadi; tahrir oʻz zina-lifti bilan saqlanadi (planEditOf), variant — butun seksiya
      const planIO: Pick<AlbumOpts, 'onSave' | 'fresh' | 'variants' | 'original'> = {
        onSave: (b2, pl) => { const d = this.store.doc, bb = d.buildings.find(x => x.id === b2); this.run(() => this.store.dispatch({ type: 'updateBuilding', id: b2, patch: { planEdit: pl && bb ? planEditOf(d, bb, pl) : undefined } })); this.clearApt(); },
        fresh: () => planApartments(this.store.doc), variants: (pl, mix, size) => sectionVariants(this.store.doc, pl, mix, size),
        original: b2 => { const d = this.store.doc; return planApartments({ ...d, buildings: d.buildings.map(x => (x.id === b2 ? { ...x, planEdit: undefined } : x)) }).find(p => p.bid === b2); } };
      const album = (view?: 'reja' | 'olcham' | 'insol' | 'variantlar') => openAlbum({ plans, bid: sel.bid, floor: fl0, view, mix: doc.settings.aptMix, section: bid2 => { const d2 = this.store.doc, fr2 = frame(d2.origin), fh2 = d2.settings.floorHeight, b0 = d2.buildings.find(x => x.id === bid2); if (!b0) return null; const sb = (x: typeof b0) => { const L = bLevels(d2.settings, x); const sp = hasAntresol(d2.settings, x) ? antresolSplit(L.fh1) : null; return { ring: x.footprint.map(fr2.toLocal), h: L.h, z0: L.z0, floors: x.floors, nonRes: x.nonRes, fh: fh2, fh1: L.fh1, ...(sp ? { antLo: sp.lo } : {}) }; }; return { sel: sb(b0), others: d2.buildings.filter(x => x.id !== bid2 && x.floors > 0).map(sb), lat: d2.origin[1] }; }, insol: this.aptInsolView(), runInsol: async () => { await this.runApts(); return this.aptInsolView(); }, fh: doc.settings.floorHeight, size: doc.settings.aptSize ?? 'M', docName: safe(doc.name), name, opt: optOf, download,
        ...planIO,
        onClose: (b2, f) => { this.planBid = b2; this.planFloor = f; this.renderPanel(); },
        // 05.11: konstruktiv tizim (devor-pilonli / karkas) — hujjat sozlamasi; oʻzgargach albom qayta ochiladi (toʻr va reja qayta hisoblanadi)
        onConstruct: (sys, b2, f, v) => { this.run(() => this.store.dispatch({ type: 'setSettings', patch: { construct: sys } })); this.clearApt(); this.planBid = b2; this.planFloor = f; this.renderPanel(); const d3 = this.store.doc, p3 = planApartments(d3); openAlbum({ plans: p3, bid: b2, floor: f, view: v, mix: d3.settings.aptMix, insol: this.aptInsolView(), runInsol: async () => { await this.runApts(); return this.aptInsolView(); }, fh: d3.settings.floorHeight, size: d3.settings.aptSize ?? 'M', docName: safe(d3.name), name, opt: optOf, download, ...planIO, onClose: (b4, f4) => { this.planBid = b4; this.planFloor = f4; this.renderPanel(); } }); } });
      insolAlbum = () => album('insol');
      const clearEdit = () => { this.run(() => this.store.dispatch({ type: 'updateBuilding', id: sel.bid, patch: { planEdit: undefined } })); this.clearApt(); this.renderPanel(); };
      body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Bino')), h('span', {}, tr('genplanda yoki xaritada bosing'))),
        h('div', { class: 'gpbox', id: 'planGp' }, genplanSvg(plans, sel.bid, name, pickAny, houses)),
        h('div', { class: 'row' }, h('b', { style: 'flex:1;font-size:13px' }, name(sel, si)), h('span', { class: 't-small' }, `${sel.f1} ${tr('qavat')}`)),
        h('div', { class: 'row', style: 'align-items:center;gap:8px' },
          h('button', { class: 'btn icon-btn btn-sm', id: 'planDown', 'aria-label': tr('Pastki qavat'), disabled: fl0 <= 1, onclick: () => setF(fl0 - 1) }, svgIcon('<path d="M15 6l-6 6 6 6"/>')),
          h('span', { id: 'planFloorLbl', style: 'flex:1;text-align:center;font-size:13px' }, h('b', {}, tf('${n}-qavat', { n: fl0 })), ` · ${tr(FLOOR_NAME[ft])}`),
          h('button', { class: 'btn icon-btn btn-sm', id: 'planUp', 'aria-label': tr('Yuqori qavat'), disabled: fl0 >= sel.f1, onclick: () => setF(fl0 + 1) }, svgIcon('<path d="M9 6l6 6-6 6"/>'))),
        h('div', { class: 'planbox', id: 'planBox', title: tr('Albomda ochish'), onclick: () => album(), html: res.svg.replace(/^<\?xml[^>]*>\s*/, '').replace(/width="[^"]*mm" height="[^"]*mm"/, 'width="100%"') }),
        h('div', { class: 'row', style: 'gap:6px' },
          h('button', { class: 'btn', style: 'flex:1', id: 'planEditBtn', onclick: () => album() }, tr('Albomda ochish')),
          h('button', { class: 'btn', id: 'planSvg', onclick: () => download(`${safe(doc.name)}_bino${si + 1}_q${fl0}.svg`, floorPlanSvg(sel, { scale: 200, dims: true, title: name(sel, si), floor: fl0, ...optOf(sel) }).svg, 'image/svg+xml') }, ...icl(DL, 'SVG'))),
        sel.edited === 'eskirgan' ? h('div', { class: 'col' }, h('div', { class: 'note warn' }, tr('Qoʻlda tahrirlangan reja eskirgan (bino, kvartira sozlamalari yoki zina-lift joyi oʻzgardi) — generatsiya qilingan reja koʻrsatilmoqda.')), h('button', { class: 'btn btn-sm', id: 'planEditClear', style: 'align-self:flex-start', onclick: clearEdit }, tr('Tahrirni oʻchirish')))
          : sel.edited === 'binokor' ? h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' }, h('span', { class: 't-small', style: 'flex:1 1 100%' }, tr('Reja Binokorda oʻzgartirilgan')),
              this.bkBor ? h('button', { class: 'btn btn-sm', id: 'planBinokor', onclick: (e: Event) => this.openBinokor(sel.bid, e.currentTarget as Element) }, tr('Binokorda ochish')) : '',
              h('button', { class: 'btn btn-sm', id: 'planEditClear', onclick: () => { const bk = this.store.doc.buildings.find(x => x.id === sel.bid)?.bk; if (!bk) return; const { j: _j, ...qol } = bk; this.run(() => this.store.dispatch({ type: 'updateBuilding', id: sel.bid, patch: { bk: qol } })); this.clearApt(); this.renderPanel(); } }, tr('Asl reja')))
          : sel.edited === 'ok' ? h('div', { class: 'row', style: 'gap:6px' }, h('span', { class: 't-small', style: 'flex:1;align-self:center' }, tr('Reja qoʻlda tahrirlangan')), h('button', { class: 'btn btn-sm', id: 'planEditClear', onclick: clearEdit }, tr('Asl reja'))) : '');
    }
    // 3D koʻrinish va qavat siljitgichi
    const maxF = Math.max(1, ...plans.map(p => p.z0 + p.f1)), fh = doc.settings.floorHeight;
    const g0 = doc.site ? Math.min(...doc.site.rings[0].map(q => { const l = frame(doc.origin).toLocal(q); return this.scene.H(l[0], l[1]); })) : 0;
    const flT = h('b', { class: 'num', style: 'font-size:12.5px;min-width:4.5em;text-align:right' }, this.aptFloor ? `${this.aptFloor} / ${maxF}` : tr('hammasi'));
    const fl = range({ min: 1, max: maxF, step: 1, value: this.aptFloor ?? maxF, id: 'aptFloor', 'aria-label': tr('Qavat'),
      oninput: v => { this.aptFloor = v >= maxF ? null : v; flT.textContent = this.aptFloor ? `${v} / ${maxF}` : tr('hammasi'); this.scene.setSection(this.aptFloor ? { kind: 'h', z: g0 + v * fh + 0.3 } : null); },
      onchange: () => this.renderPanel() });
    body.append(h('div', { class: 'glabel' }, h('span', {}, tr('3D da kvartiralar'))),
      h('div', { class: 'seg sm', role: 'group', id: 'apt3d' }, ...([['yoq', 'Yoʻq'], ['tur', 'Turi boʻyicha'], ['insol', 'Insolyatsiya']] as const).map(([k, t]) => h('button', { 'aria-pressed': this.apt3d === k, 'data-a3d': k, onclick: () => { this.apt3d = k; this.renderPanel(); } }, tr(t)))),
      h('div', { class: 'row', style: 'align-items:center;gap:10px' }, h('span', { class: 't-small', style: 'width:50px' }, tr('Qavat')), h('div', { style: 'flex:1;min-width:0' }, fl), flT));
    body.append(
      h('div', { class: 'glabel' }, h('span', {}, tr('Hisob sanasi')), h('span', {}, this.normSet() === 'UA' ? 'ДБН В.2.2-15:2019, 10.2' : 'SanQvaN 0102-25, 95')),
      h('div', { class: 'seg sm', role: 'group', title: this.normSet() === 'UA' ? '22.03–22.09' : tr('95-band davri chegarasi (22.03–22.09)') }, ...([['03-22', '22 mart'], ['09-22', '22 sentabr']] as const).map(([k, t]) => h('button', { 'aria-pressed': this.aptDate === k, onclick: () => { this.aptDate = k; this.renderPanel(); } }, tr(t)))),
      h('button', { class: 'btn btn-primary btn-block', id: 'aptGo', disabled: this.apt.busy, onclick: () => void this.runApts() }, ...(this.apt.busy ? [kutYoz(tr('Hisoblanmoqda…'))] : icl(SUN, tr('Derazalar insolyatsiyasi')))));
    const st = this.apt.stats;
    if (st) {
      const pct = (a: number, b = st.apts) => fmt(b ? a / b * 100 : 0, 0) + ' %';
      const leg = (items: [number, string][]) => h('div', { class: 'leg' }, ...items.map(([c, t]) => h('div', {}, h('i', { style: `background:${hex(c)}` }), h('span', {}, tr(t)))));
      body.append(
        this.normSet() === 'UA' ? '' : h('div', { class: 'seg sm', role: 'group' }, ...([['insol', 'Insolyatsiya'], ['west', 'Yoʻnalish (15)']] as const).map(([k, t]) => h('button', { 'aria-pressed': this.aptMode === k, 'data-am': k, onclick: () => { this.aptMode = k; this.showApts(); this.renderPanel(); } }, tr(t)))),
        h('div', { class: 'group', id: 'aptSt' }, h('div', { class: 'li' }, h('span', { class: 'k' }, h('b', {}, `${fmt(st.bothOk)} / ${fmt(st.apts)} ${tr('kvartira mos')}`), ` (${pct(st.bothOk)})`,
          h('span', { class: 'sub' }, `${tr('insolyatsiya')} ${pct(st.insolOk)}${this.normSet() === 'UA' ? '' : ` · ${tr('gʻarb taqiqi')} ${pct(st.westOk)} · ${tr('janub/sharq talabi')} ${pct(st.seOk)}`} · ${tr('yashash xonalari')} ${pct(st.roomsOk, st.rooms)}`),
          h('span', { class: 'sub' }, st.byRooms.map(r => `${r.k} ${tr('xonali')} ${fmt(r.n)} (${pct(r.ok, r.n)} ${tr('mos')})`).join(' · ') + (this.apt.ms ? ` · ${fmt(this.apt.pts.length)} ${tr('deraza')}, ${fmt(this.apt.ms / 1000, 1)} s` : ''))))),
        this.normSet() === 'UA' ? leg([[0x3fa66b, 'Uzluksiz ≥ 2,5 soat'], [0xb7cf4f, 'Faqat uzlukli'], [0xd9534f, 'Yetarli emas'], [0xd6d2c8, 'Oshxona / yordamchi']])
          : this.aptMode === 'insol'
          ? leg([[0x3fa66b, 'Uzluksiz ≥ 2 soat'], [0xb7cf4f, 'Faqat uzlukli (eski 8.5 — mos emas)'], [0xd9534f, 'Yetarli emas'], [0xd6d2c8, 'Oshxona / yordamchi']])
          : leg([[0x3fa66b, 'Yashash xonasi — mos'], [0xf29a4a, 'Janub/sharq talabi bajarilmagan (15-band)'], [0xd9534f, 'Gʻarbga (200–290°) — yoʻl qoʻyilmaydi'], [0xd6d2c8, 'Oshxona / yordamchi']]));
      const worst = st.bySec.filter(x => x.bad > 0).sort((a, b) => b.bad / b.apts - a.bad / a.apts).slice(0, 8);
      if (worst.length) body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Eng muammoli seksiyalar'))),
        h('div', { class: 'group', id: 'aptWorst' }, ...worst.map(x => { const i = plans.findIndex(p => p.bid === x.bid);
          return h('button', { class: 'li', onclick: () => { this.sel = x.bid; this.scene.select(x.bid); } },
            h('span', { class: 'k' }, i >= 0 ? `${i + 1}-bino` : tr('Bino'), h('span', { class: 'sub' }, `${fmt(x.bad)} / ${fmt(x.apts)} ${tr('kvartira mos emas')} · ${x.west ? `${tr('shundan')} ${fmt(x.west)} — ${tr('yoʻnalish (15-band)')}` : tr('insolyatsiya')}`)),
            chev()); })));
      body.append(h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' },
        insolAlbum ? h('button', { class: 'btn btn-sm', id: 'aptInsolPlan', onclick: insolAlbum }, ...icl(SUN, tr('Qavat rejasida koʻrish'))) : '',
        h('button', { class: 'btn btn-sm btn-ghost', onclick: () => { this.clearApt(); this.renderPanel(); this.renderKpi(); } }, ...icl(EYE, tr('Belgilarni yashirish')))));
    }
    body.append(h('details', { class: 'how' }, h('summary', {}, svgIcon(IC.info), tr('Hisob qanday')), h('div', {}, tr(this.normSet() === 'UA' ? 'Hisob: har qavatdagi har xona derazasi (pol + 1,2 m), 10 daqiqalik qadamlar, quyosh > 3° va fasad oldida; soya — loyiha binolari, saqlanadigan va atrofdagi (350 m) binolar. Yashash xonalari kvartiraning eng yaxshi derazalarini oladi, oshxona — gʻarbiy yoki shimoliy (optimistik sxema; aniq reja keyingi bosqichda). Balkon, lodjiya va deraza qiyaliklari soyasi hisobga olinmaydi. Meʼyor: ДБН В.2.2-15:2019, 10.2; 2,5 soat — amaldagi matnda tasdiqlanmagan.' : 'Hisob: har qavatdagi har xona derazasi (pol + 1,2 m), 10 daqiqalik qadamlar, quyosh > 3° va fasad oldida; soya — loyiha binolari, saqlanadigan va atrofdagi (350 m) binolar. Yashash xonalari kvartiraning eng yaxshi derazalarini oladi, oshxona — gʻarbiy yoki shimoliy (optimistik sxema; aniq reja keyingi bosqichda). Balkon, lodjiya va deraza qiyaliklari soyasi hisobga olinmaydi. Meʼyor: SanQvaN 0102-25, 94, 95, 15-bandlar (asl matndan).'))));
  }

  private districtField(): HTMLElement {
    const doc = this.store.doc, cur = this.distLive(), r = demoRow(cur);   // 05.12: sukut (Toshkent shahri) — joyning tumani koʻrsatiladi
    // stat.uz — faqat Oʻzbekiston tumanlari; boshqa davlatda Toshkent raqamlari chalgʻitadi (egasi, 24.10)
    const cc = placeOf(doc.origin[0], doc.origin[1]).country; if (this.normSet() === 'UA' || cc === 'UA') return hromadaBox(doc);   // 22.12: Ukrainada — hromada aholisi
    if (cc !== 'UZ') return h('div', { class: 'col', id: 'demoBox' }, h('div', { class: 'glabel' }, h('span', {}, tr('Aholi yosh tarkibi')), h('span', {}, 'stat.uz')),
      h('span', { class: 't-small', id: 'demoAbroad' }, tr('Faqat Oʻzbekiston tumanlari uchun (stat.uz). Bu davlat uchun aholi maʼlumoti hali ulanmagan.')));
    const sel = dropdown({ id: 'district', 'aria-label': tr('Aholi yosh tarkibi (stat.uz)'), onchange: v => { const sp = seisForDistrict(v); this.run(() => this.store.dispatch({ type: 'setSettings', patch: { district: v, ...(sp ? { seisPlace: seisKey(sp), seismic: sp.b } : {}) } })); } },   // 04.11: seysmiklik ham shu shahardan (1-ilova)
      demoTree().flatMap(t => [t.region, ...t.parts].map(x => ({ value: x.code, label: x.code === t.region.code ? `${x.name} (${tr('jami')})` : x.name, selected: x.code === cur, group: t.region.name }))));
    const k = r ? perThousand(r) : null;
    // 07.12 (T1): Toshkent shahrida tuman joydan aniqlanmaydi — tanlanmagan boʻlsa eslatma (narx va aholi tarkibi shunga bogʻliq)
    const pick = NO_AUTO_DISTRICT.has(cur) ? h('span', { class: 't-small', id: 'distPick' }, tr('Toshkent shahrida tuman joydan aniqlanmaydi — roʻyxatdan tanlang: sotuv narxi va aholi tarkibi tumanga bogʻliq.')) : '';
    return h('div', { class: 'col', id: 'demoBox' }, h('div', { class: 'glabel' }, h('span', {}, tr('Aholi yosh tarkibi')), h('span', {}, 'stat.uz')), sel, pick,
      r && k ? h('span', { class: 't-small' }, tf('${fmt(r.pop)} kishi (${DEMO.year}). 1000 kishiga: maktab yoshi (7–17) ${fmt(k.school, 0)}, maktabgacha (3–6) ${fmt(k.mtm, 0)}, 65+ — ${fmt(k.elderly, 0)}. Maktab va MTM tekshiruvida taqqoslanadi; 3–5 yosh qoldiq usulida hisoblangan.', { 'fmt(r.pop)': fmt(r.pop), 'DEMO.year': DEMO.year, 'fmt(k.school, 0)': fmt(k.school, 0), 'fmt(k.mtm, 0)': fmt(k.mtm, 0), 'fmt(k.elderly, 0)': fmt(k.elderly, 0) })) : '');
  }

  /* ---------- 5-bosqich: xizmatlar va piyoda ---------- */
  private svc: { busy: boolean; err: string; poi: PoiBundle | null; res: SvcResult[] | null; sel: Svc; demand: Demand[]; net: Net | null; src: Record<string, XY[]>; /** 22.12: har obyekt markazi (src — chegara nuqtalari) */ obj?: Record<string, XY[]>; ms: number; buildings?: unknown } = { busy: false, err: '', poi: null, res: null, sel: 'mtm', demand: [], net: null, src: {}, ms: 0 };
  private svcRule: Result | null = null;
  /** bekatgacha radius tafsiloti (core/transit.ts) — oxirgi hisobdan */
  private svcTr: { cat: CityCat; auto: boolean; city: ReturnType<typeof cityOf>; dh: number; relief: boolean; blocks: { i: number; use: Use; zone: StopZone; r: number }[] } | null = null;
  private trCatOpen = false;
  private poiKind: Svc = 'mtm';
  private poiName = '';

  static POI_WAIT = 20_000;
  private async loadPoi(force = false): Promise<void> {
    if (this.svc.busy) return;
    // 04.11 (Murad Buildings sinovi, 5-band — «Overpass kutib qotadi, 30+ s natija ham, xato ham yoʻq»): loyihaning oʻz maktab, MTM va
    // h.k. obyektlari boʻyicha radiuslar darhol hisoblanadi; OSM ≤ 20 s kutiladi, keyin aniq xabar (kech kelgan javob — keshga va natijaga)
    this.svc.busy = true; this.svc.err = '';
    if (!this.svc.res) this.runServices(true);
    this.renderPanel();
    const p = this.ctxMgr.loadPoi(this.store.doc.origin, force);
    let late = false;
    try { this.svc.poi = await Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), Editor.POI_WAIT))]); }
    catch (e) {
      const to = (e as Error).message === 'timeout'; late = to;
      this.svc.err = to ? tf('OSM ${s} s ichida javob bermadi — natija faqat loyiha obyektlari va kontekst yoʻllari bilan. «Qayta urinish» yoki obyektni qoʻlda qoʻshing (pastda).', { s: Math.round(Editor.POI_WAIT / 1000) })
        : tf('OSM obyektlari yuklanmadi: ${e}. Faqat loyiha obyektlari va kontekst yoʻllari bilan hisoblanadi.', { e: (e as Error).message });
    }
    // 22.12: shu orada Chizmadon ochilgan boʻlsa — xizmat radiusi varaqlari obyektlar bilan yangilanadi (chCtxCb)
    if (late) p.then(b => { if (this.svc.poi) return; this.svc.poi = b; this.svc.err = ''; this.runServices(this.step.id !== 'xizmat'); this.chCtxCb?.(); }).catch(() => {});
    this.svc.busy = false; this.runServices(); if (this.svc.poi) this.chCtxCb?.();
  }

  /** quiet — faqat hisob (sahna va panel yangilanmaydi): albom va varaqlar uchun (02.11) */
  private runServices(quiet = false): void {
    const doc = this.store.doc, fr = frame(doc.origin), t0 = performance.now();
    const net = walkNet(doc, this.svc.poi?.roads ?? this.ctxRoads());
    const demand: Demand[] = doc.buildings.filter(b => useDef(b.use).res > 0 && b.gen?.kind !== 'stilobat' && b.floors > b.nonRes).map(b => {
      const r = b.footprint.map(fr.toLocal); return { p: centroid(r), w: area(r) * (b.floors - b.nonRes) * resShare(b.use, b.nonRes), bid: b.id };
    });
    const blocks = this.plan().blocks;
    const src: Record<string, { pts: XY[] }[]> = {}; const add = (k: Svc, pts: XY[]) => (src[k] ??= []).push({ pts });
    // 22.12 (albom qayta tekshiruvi): varaqdagi belgi — har obyektga bitta (markazi); masofa esa chegara nuqtalaridan (src) oʻlchanadi.
    // Oldin maktab kvartali chegarasidagi 30 nuqtaning har biri alohida belgi boʻlib chiqardi
    const obj: Record<string, XY[]> = {}; const addO = (k: Svc, p: XY) => (obj[k] ??= []).push(p);
    const MAP: Partial<Record<Use, Svc>> = { maktab: 'maktab', mtm: 'mtm', poliklinika: 'poliklinika', savdo: 'savdo', sport: 'sport', ijtimoiy: 'mahalla' };
    blocks.forEach(b => { const k = MAP[b.use]; if (k) { add(k, boundaryPts(b.rings[0])); addO(k, centroid(b.rings[0])); } });
    doc.buildings.forEach(b => {
      const r = b.footprint.map(fr.toLocal), k = MAP[b.use], c = centroid(r);
      if (k) { add(k, boundaryPts(r)); if (!blocks.some(bl => MAP[bl.use] === k && pointIn(c, bl.rings))) addO(k, c); }   // oʻz kvartali ichidagi bino — kvartal belgisi yetadi
      else if (b.nonRes > 0 && useDef(b.use).res > 0) { add('savdo', [c]); addO('savdo', c); }
    });
    // OSM obyektlari: uchastka ichidagilari buziladi (saqlanadigan bino ichidagisi bundan mustasno)
    const site = doc.site?.rings.map(r => r.map(fr.toLocal)) ?? null, keep = new Set(doc.keep), kept = this.scene.inSite.filter(b => keep.has(b.id));
    let dropped = 0;
    (this.svc.poi?.pois ?? []).forEach(p => { const q = fr.toLocal(p.at); if (site && pointIn(q, site) && !kept.some(b => pointIn(q, b.rings))) { dropped++; return; } add(p.kind, [q]); addO(p.kind, q); });
    doc.pois.forEach(p => { const q = fr.toLocal(p.at); add(p.kind, [q]); addO(p.kind, q); });   // qoʻlda belgilangan mavjud obyektlar
    // bekatgacha radius: hudud turi (kvartal funksiyasidan), shahar toifasi, markaz, relyef — ShNQ 2.07.01-23, 382–383-band
    // 14.11 audit: stat.uz shahri faqat Oʻzbekiston toʻplamida; xorijda toifa — qoʻlda (andoza — aholisiz)
    const T = doc.settings.transit, city = this.normSet() === 'UZ' ? cityOf(this.distLive()) : null, cat: CityCat = T.cat ?? cityCategory(city?.pop ?? 0);
    const relief = !!this.ctxMgr.current?.terrain && doc.context.layers.relief;
    const stops = (src.bekat ?? []).flatMap(o => o.pts);
    let dh = 0;
    if (T.relief && relief && stops.length) for (const d of demand) {
      let best: XY | null = null, bd = Infinity; for (const q of stops) { const x = Math.hypot(q[0] - d.p[0], q[1] - d.p[1]); if (x < bd) { bd = x; best = q; } }
      if (best && bd <= 1500) dh = Math.max(dh, Math.abs(this.scene.H(d.p[0], d.p[1]) - this.scene.H(best[0], best[1])));
    }
    dh = Math.round(dh);
    const blockOf = (p: XY) => blocks.find(b => pointIn(p, b.rings));
    // 04.11 (audit): 38-jadval — yakka/blokli (tomorqali) uylar hududida MTM 500 m, dorixona 800 m
    const lowIds = new Set(doc.buildings.filter(b => b.gen?.plot || b.gen?.kind === 'uy' || b.gen?.kind === 'taunhaus' || b.use === 'yakka').map(b => b.id));
    // 19.12.2026: Ukraina — ДБН Б.2.2-12:2019, дод. Е.5 va п. 10.4.9 (koʻp qavatli — 6 qavat va undan baland, TALQIN)
    const ua = this.normSet() === 'UA', defs = ua ? SERVICES_UA : undefined, tall = new Set(doc.buildings.filter(b => b.floors + (b.z0 ?? 0) >= 6).map(b => b.id));
    const uaZ = (id?: string): 'past' | 'kop' | false => !ua ? false : id != null && !tall.has(id) ? 'past' : 'kop';
    for (const d of demand) { const b = blockOf(d.p); d.r = { bekat: stopRadius(stopZone(b?.use ?? 'turar'), cat, T.center, dh, uaZ(d.bid)).r, ...(lowIds.has(d.bid) ? ua ? LOW_DENSITY_R_UA : LOW_DENSITY_R : {}) }; }
    this.svcTr = { cat, auto: !T.cat, city, dh, relief, blocks: blocks.map((b, i) => ({ i, use: b.use, zone: stopZone(b.use), r: stopRadius(stopZone(b.use), cat, T.center, dh, ua && (() => { const d = demand.find(x => pointIn(x.p, b.rings)); return uaZ(d?.bid); })()).r })) };
    const res = analyze(net, demand, src as Record<Svc, { pts: XY[] }[]>, defs);
    this.svc = { ...this.svc, res, demand, net, src: Object.fromEntries(Object.entries(src).map(([k, v]) => [k, v.flatMap(o => o.pts)])), obj, ms: performance.now() - t0, buildings: doc.buildings };
    // 11.11 (L6): OSM yuklanmagan va obyekt topilmagan tur — baholanmaydi (qizil 0 % emas; «tuman yomon» boʻlib koʻrinardi)
    const noOsm = !this.svc.poi, unk = (r: SvcResult) => noOsm && r.sources === 0;
    const bad = res.filter(r => !unk(r) && r.share < 0.999), nUnk = res.filter(unk).length, fmtR = (r: SvcResult) => `${svcDef(r.kind).name} ${rTxt(r)} — ${fmt(r.share * 100, 0)} %`;
    this.svcRule = !demand.length ? null : {
      id: 'service-radius', title: 'Xizmat koʻrsatish radiuslari (piyoda)', source: { doc: 'ShNQ 2.07.01-23', edition: '2023', clause: '539-band, 38-jadval (shahar); bekatlar — 382-band', verified: true },
      status: bad.some(r => r.share < 0.8) ? 'fail' : bad.length || nUnk ? 'review' : 'pass', value: res.filter(r => !unk(r) && r.share >= 0.999).length, unit: `/ ${res.length} tur`, limit: `${res.length} / ${res.length}`,
      note: `Aholi ulushi (turar joy maydoni boʻyicha) radius ichida: ${res.map(fmtR).join('; ')}. Masofa — piyoda tarmogʻi boʻylab (OSM + loyiha koʻchalari). Manba: loyiha parsellari va OSM obyektlari${dropped ? ` (uchastka ichidagi ${dropped} ta OSM obyekti buziladi deb chiqarildi)` : ''}. Bekat radiusi: shahar toifasi «${catName(cat)}»${T.cat ? ' (qoʻlda)' : ' (andoza)'}, ${T.center ? 'umumshahar markazi, ' : ''}hudud turi kvartal funksiyasidan${dh ? `, relyef tuzatmasi −${Math.round(dh / 10 * 50)} m (farq ${dh} m)` : ''} — 382–383-band. Metro 800 m — taxmin (ShNQ da yoʻq). OSM toʻliq emas — natija pastki baho.`,
    };
    if (ua && this.svcRule) {   // DBN: radiusi ilovada yoʻq xizmatlar (poliklinika, mahalla) baholanmaydi; metro — bor boʻlsagina
      const rs = res.filter(r => uaSvcRule(r.kind) && (r.kind !== 'metro' || r.sources > 0)), known = rs.filter(r => !unk(r)), low = known.filter(r => r.share < 0.999);
      this.svcRule = { id: 'ua-radius', title: 'Xizmat radiuslari (DBN)', source: { doc: 'ДБН Б.2.2-12:2019', edition: '2019, Зміна № 1 (актуалізована редакція)', clause: 'дод. Е.5; п. 10.4.6, 10.4.9', verified: true },
        status: low.some(r => r.share < 0.8) ? 'fail' : low.length || known.length < rs.length ? 'review' : 'pass', value: known.length - low.length, unit: `/ ${rs.length} tur`, limit: `${rs.length} / ${rs.length}`,
        note: `Aholi ulushi (turar joy maydoni boʻyicha) radius ichida: ${rs.map(fmtR).join('; ')}. Masofa — piyoda tarmogʻi boʻylab.` };
    }
    if (quiet) return;
    this.showSvc(); this.renderPanel(); this.renderKpi();
  }

  private showSvc(): void {
    const S = this.svc, r = S.res?.find(x => x.kind === S.sel); if (!r || !S.net) { this.scene.setNetMap(null); return; }
    const R = r.r, col = (d: number) => d <= R * 0.5 ? 0x1a9850 : d <= R ? 0x91cf60 : d <= R * 1.5 ? 0xfdae61 : d < Infinity ? 0xd73027 : 0xb9b5ad;
    const segs = S.net.segs.map(([a, b]) => ({ a: S.net!.xy[a], b: S.net!.xy[b], color: col(Math.min(r.D[a], r.D[b])) }));
    const dots = [...(S.src[S.sel] ?? []).map(p => ({ p, color: 0x2a6fb0, size: 9 })), ...S.demand.map((d, i) => ({ p: d.p, color: r.dist[i] <= r.rd[i] ? 0x1a9850 : 0xd73027, size: 12 }))];
    this.scene.setNetMap(segs, dots);
  }

  /** Bekatgacha radius (MR-Q3): shahar toifasi, hudud turlari, markaz va relyef — ShNQ 2.07.01-23, 382–383-band */
  private transitBox(): HTMLElement {
    const doc = this.store.doc, T = doc.settings.transit, X = this.svcTr;
    if (!X) return h('span');
    const set = (patch: Partial<typeof T>) => { this.run(() => this.store.dispatch({ type: 'setSettings', patch: { transit: { ...T, ...patch } } })); this.runServices(); };
    const uaT = this.normSet() === 'UA' ? 'kop' as const : false, big = !!uaT || X.cat === 'engyirik' || X.cat === 'yirik', base0 = stopRadius('odatiy', X.cat, T.center, 0, uaT).base;
    const tbl = (head: string[], rows: (string | Node)[][]) => h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ...head.map(x => h('th', {}, x)))), h('tbody', {}, ...rows.map(r => h('tr', {}, ...r.map((c, i) => h('td', i === 1 ? { class: 'num' } : {}, c))))));
    const catSel = this.trCatOpen ? dropdown({ id: 'trCat', 'aria-label': tr('Shahar toifasi'), onchange: v => { this.trCatOpen = false; set({ cat: v === '' ? null : v as CityCat }); } },
      [{ value: '', label: `${tr('Avtomatik (andoza)')}${X.city ? ` · ${catName(cityCategory(X.city.pop))}` : ''}`, selected: !T.cat }, ...CITY_CATS.map(c => ({ value: c.id, label: `${tr(c.name)} · ${c.range}`, selected: T.cat === c.id }))]) : '';
    const shown = X.blocks.filter(b => useDef(b.use).res > 0 || b.zone !== 'odatiy');
    return h('div', { class: 'group', id: 'trBox', style: 'padding:12px;display:flex;flex-direction:column;gap:10px' },
      h('div', { class: 'row', style: 'align-items:baseline;gap:8px' }, h('b', { style: 'font-size:13.5px;flex:1' }, tr('Bekatgacha radius')), h('span', { class: 'norm' }, svgIcon(IC.book), tr('382–383-band'))),
      h('div', { class: 'group' }, h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Shahar toifasi'),
        h('span', { class: 'sub' }, X.city ? `${X.city.name} · ${fmt(X.city.pop)} ${tr('kishi')} (stat.uz, ${DEMO.year})${X.city.city ? '' : ` — ${tr('shahar emas, toifani tekshiring')}`}` : this.normSet() !== 'UZ' ? tr('Xorijiy loyiha: aholi maʼlumoti yoʻq — toifani qoʻlda tanlang') : tr('hudud tanlanmagan'))),
        h('span', { class: 'v', id: 'trCatV' }, tr(catName(X.cat))), h('span', { class: `chip ${X.auto ? 'warn' : 'na'}` }, X.auto ? tr('andoza') : tr('qoʻlda')))),
      this.trCatOpen ? catSel : h('button', { class: 'btn btn-sm', id: 'trCatEdit', style: 'align-self:flex-start', onclick: () => { this.trCatOpen = true; this.renderPanel(); } }, ...icl(IC.pencil, tr('Toifani qoʻlda oʻzgartirish'))),
      h('details', { class: 'gen-more', id: 'trTbl' }, h('summary', {}, tr('Toifa va radius jadvallari')), h('div', { class: 'col', style: 'gap:8px;margin-top:8px' },
      uaT ? tbl([tr('Hudud'), tr('Radius'), tr('Band')], [
        [tr('Koʻp qavatli turar joy'), '500 m', '10.4.9'], [tr('Oʻrta va kam qavatli, yakka uylar'), '600 m', '10.4.9'], [tr('Umumshahar markazi'), '250 m', '10.4.9'], [tr('Ommaviy dam olish va sport zonasi'), '800 m', '10.4.9'], [tr('Metro'), '700 m', '10.4.6']]) : '',
      uaT ? '' : tbl([tr('Toifa'), tr('Aholi')], CITY_CATS.map(c => [tr(c.name), c.range])),
      uaT ? '' : tbl([tr('Hudud'), tr('Radius'), tr('Band')], [
        [tr('Turar joy, ishxona (odatdagi)'), '400 m', '382'],
        [tr('Yakka tartibdagi uy-joy'), h('span', {}, '600 m', h('br'), h('span', { class: 't-small' }, `${tr('oʻrta, kichik')}: 800`)), tr('382, 2-qism')],
        [h('span', {}, tr('Umumshahar markazi'), h('br'), h('span', { class: 't-small' }, tr('eng yirik, yirik shaharlarda'))), '250 m', '383'],
        [tr('Ommaviy dam olish va sport zonasi'), '800 m', '383']]))),
      shown.length ? h('div', { class: 'glabel' }, h('span', {}, tr('Kvartallar boʻyicha')), h('span', {}, tr('funksiyadan avtomatik'))) : '',
      shown.length ? h('div', { class: 'group flat', id: 'trBlocks' }, ...shown.map(b => h('div', { class: 'li' }, h('span', { class: 'k' }, `${this.unitName(b.i)} · ${useDef(b.use).name}`, h('span', { class: 'sub' }, tr(ZONE_NAME[b.zone]))), h('span', { class: 'v' }, `${b.r} m`)))) : '',
      h('div', { class: 'group' },
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Loyiha umumshahar markazida'), h('span', { class: 'sub' }, tr('yoqilsa — 250 m (faqat eng yirik va yirik shahar)'))),
          sw({ id: 'trCenter', label: tr('Loyiha umumshahar markazida'), on: T.center, disabled: !big && !T.center, onchange: v => set({ center: v }) })),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Murakkab relyef tuzatmasi'), h('span', { class: 'sub' }, tr('har 10 m balandlik farqiga −50 m · relyef: 1-qadam'))),
          sw({ id: 'trRelief', label: tr('Murakkab relyef tuzatmasi'), on: T.relief, onchange: v => set({ relief: v }) }))),
      T.relief ? h('span', { class: 't-small', id: 'trDh' }, !X.relief ? tr('Relyef yuklanmagan (1-qadam, «Atrofni yuklash») — tuzatma qoʻllanmadi.')
        : X.dh ? tf('Uchastka va bekat orasidagi eng katta farq ${X.dh} m → radius −${cut} m (${base} → ${r} m).', { 'X.dh': X.dh, cut: Math.round(X.dh / 10 * 50), base: base0, r: stopRadius('odatiy', X.cat, T.center, X.dh, uaT).r })
        : tr('Uchastka va bekatlar orasida sezilarli balandlik farqi yoʻq.')) : '');
  }

  private xizmatPanel(body: HTMLElement): void {
    const S = this.svc, hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
    if (!S.res && !S.busy && !S.err) queueMicrotask(() => void this.loadPoi());
    if (S.busy) body.append(h('div', { class: 'note' }, kutYoz(tr('OSM: maktab, bogʻcha, poliklinika, dorixona, doʻkonlar va 2 km piyoda yoʻllari yuklanmoqda…'))));
    if (S.err && S.err !== 'yashirildi') body.append(h('div', { class: 'note warn', id: 'svcErr' }, S.err), h('button', { class: 'btn btn-sm', id: 'svcRetry', onclick: () => void this.loadPoi(true) }, ...icl(DL, tr('Qayta urinish'))));
    if (S.res) {
      if (S.buildings !== this.store.doc.buildings) body.append(h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 't-small', style: 'flex:1' }, tr('Loyiha oʻzgardi — natija eskirgan.')), h('button', { class: 'btn btn-sm', onclick: () => this.runServices() }, tr('Qayta hisoblash'))));
      const cls = (x: number) => x >= 0.999 ? ['ok', 'pass'] : x >= 0.8 ? ['warn', 'review'] : ['bad', 'fail'];
      body.append(h('div', { class: 'group' }, h('table', { class: 'tbl', id: 'svcTab' },
        h('thead', {}, h('tr', {}, h('th', {}, tr('Xizmat')), h('th', {}, tr('Radius')), h('th', {}, tr('Obyekt')), h('th', {}, tr('Aholi')))),
        h('tbody', {}, ...S.res.map(r => h('tr', { 'data-svc': r.kind, 'aria-selected': r.kind === S.sel, style: `cursor:pointer;${r.kind === S.sel ? 'background:var(--sel-soft)' : ''}`, onclick: () => { this.svc.sel = r.kind; this.showSvc(); this.renderPanel(); } },
          h('td', {}, tr(svcDef(r.kind).name)), h('td', { class: 'num', style: 'white-space:nowrap' }, rTxt(r)), h('td', { class: 'num' }, String(r.sources)),
          h('td', {}, !S.poi && r.sources === 0
            ? h('span', { class: 'chip na', 'data-s': 'na', title: tr('OSM javob bermadi — obyektlar yuklanmadi. «Qayta urinish» yoki obyektni qoʻlda qoʻshing.') }, tr('yuklanmadi'))   // 11.11 (L6): qizil 0 % emas
            : h('span', { class: `chip ${cls(r.share)[0]}`, 'data-s': cls(r.share)[1] }, `${fmt(r.share * 100, 0)} %`))))))));
      const r = S.res.find(x => x.kind === S.sel)!, def = svcDef(S.sel, this.normSet() === 'UA'), far = S.demand.map((_d, i) => r.dist[i] > r.rd[i] ? r.dist[i] : -1).filter(x => x >= 0);
      body.append(h('div', { class: 'col', id: 'svcSt' }, h('b', { style: 'font-size:12.5px' }, `${tr(def.name)}: ${tr(def.note)}`),
        // 14.11 audit: maʼlumot yoʻq paytda xulosa chiqarilmaydi; topilmasa — «OSM maʼlumotida topilmadi» (11.11 qarori)
        r.sources === 0 ? h('span', { class: 't-small', id: 'svcNoData' }, tr(!S.poi ? 'OSM maʼlumoti yuklanmadi — xulosa chiqarilmaydi. «Qayta urinish» yoki obyektni xaritaga qoʻshing.' : 'Atrofda OSM maʼlumotida topilmadi — obyekt boʻlsa, xaritaga qoʻshing.')) :
        h('span', { class: 't-small' }, far.length ? tf('${fmt(far.length)} / ${fmt(S.demand.length)} seksiya radiusdan tashqarida, eng uzoq ${Number.isFinite(Math.max(...far)) ? fmt(Math.max(...far), 0) + \' m\' : \'yetib boʻlmaydi\'}', { 'fmt(far.length)': fmt(far.length), 'fmt(S.demand.length)': fmt(S.demand.length), "Number.isFinite(Math.max(...far)) ? fmt(Math.max(...far), 0) + ' m' : 'yetib boʻlmaydi'": Number.isFinite(Math.max(...far)) ? fmt(Math.max(...far), 0) + ' m' : tr('yetib boʻlmaydi') }) : tf('Barcha ${fmt(S.demand.length)} seksiya radius ichida', { 'fmt(S.demand.length)': fmt(S.demand.length) }),
          r.far ? tf(' · ${r.far} ta obyekt tarmoqdan tashqarida (toʻgʻri masofa × 1,3)', { 'r.far': r.far }) : '')),
        this.transitBox(),
        h('div', { class: 'leg' }, ...([[0x1a9850, `≤ ${r.r / 2} m`], [0x91cf60, `≤ ${r.r} m`], [0xfdae61, `≤ ${r.r * 1.5} m`], [0xd73027, `> ${r.r * 1.5} m`], [0x2a6fb0, tr('Obyekt (loyiha yoki OSM)')]] as [number, string][]).map(([c, t]) => h('div', {}, h('i', { style: `background:${hex(c)}` }), h('span', {}, t)))),
        h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' }, h('button', { class: 'btn btn-sm', onclick: () => void this.loadPoi(true) }, ...icl(DL, tr('OSM dan yangilash'))), h('button', { class: 'btn btn-sm btn-ghost', onclick: () => { this.svc.res = null; this.svc.err = 'yashirildi'; this.scene.setNetMap(null); this.renderPanel(); } }, ...icl(EYE, tr('Yashirish')))),
        h('span', { class: 't-small' }, `${fmt(S.poi?.pois.length ?? 0)} ${tr('OSM obyekt')}, ${fmt(S.net?.segs.length ?? 0)} ${tr('yoʻl boʻlagi')} · ${fmt(S.ms, 0)} ms`));
    } else if (S.err === 'yashirildi') body.append(h('button', { class: 'btn btn-primary btn-block', onclick: () => { this.svc.err = ''; void this.loadPoi(); } }, ...icl(WALK, tr('Xizmatlar tahlili'))));
    // qoʻlda obyekt qoʻshish (OSM da yoʻq bogʻcha, maktab…)
    const doc = this.store.doc, fr = frame(doc.origin);
    const kindSel = dropdown({ id: 'poiKind', 'aria-label': tr('Turi'), onchange: v => { this.poiKind = v as Svc; } }, SERVICES.map(x => ({ value: x.id, label: tr(x.name), selected: x.id === this.poiKind })));
    const nameIn = h('input', { class: 'input', id: 'poiName', 'aria-label': tr('Nomi'), placeholder: tr('Nomi'), title: tr('Nomi (ixtiyoriy), masalan 45-MTM'), value: this.poiName }) as HTMLInputElement;
    nameIn.oninput = () => { this.poiName = nameIn.value; };
    const placing = this.tool instanceof ClickTool && this.tool.hint.startsWith('Obyekt');
    body.append(h('div', { class: 'col', id: 'poiBox' }, h('div', { class: 'glabel' }, h('span', {}, tr('Mavjud obyektni qoʻlda qoʻshish'))),
      h('div', { class: 'row2' }, kindSel, nameIn),
      h('div', { class: 'opts' }, `${SERVICES.length} ${tr('tur')}: ${SERVICES.map(x => tr(x.name)).join(' · ')}`),
      h('button', { class: placing ? 'btn btn-primary btn-block' : 'btn btn-block', id: 'poiAdd', onclick: () => placing ? this.setTool(null) : this.setTool(new ClickTool('Obyekt joyini bosing (kirish yoki uchastka chegarasi) · Esc — tugatish', xy => {
        this.run(() => this.store.dispatch({ type: 'addPoi', poi: { id: uid('poi_'), kind: this.poiKind, at: fr.toGeo(xy), ...(this.poiName.trim() ? { name: this.poiName.trim() } : {}) } }));
        this.poiName = ''; if (this.svc.res) this.runServices();
      })) }, ...(placing ? [tr('Qoʻshishni tugatish')] : icl(IC.plus, tr('Xaritada belgilash')))),
      doc.pois.length ? h('div', { class: 'group', id: 'poiList' }, ...doc.pois.map(p => h('div', { class: 'li' }, h('span', { class: 'k' }, tr(svcDef(p.kind).name), h('span', { class: 'sub' }, p.name ?? tr('nomsiz'))),
        h('button', { class: 'btn icon-btn btn-sm btn-ghost', 'aria-label': tr('Oʻchirish'), onclick: (e: Event) => { e.stopPropagation(); this.run(() => this.store.dispatch({ type: 'removePoi', id: p.id })); if (this.svc.res) this.runServices(); } }, svgIcon(IC.trash))))) : ''));
    body.append(h('span', { class: 'norm' }, svgIcon(IC.book), 'ShNQ 2.07.01-23 · 539-band, 38-jadval'),
      h('span', { class: 'norm' }, svgIcon(IC.book), tr('ShNQ 2.07.01-23 · 382–383-band (bekat)')),
      h('details', { class: 'how' }, h('summary', {}, svgIcon(IC.info), tr('Masofa qanday oʻlchanadi')), h('div', {}, tr('Meʼyor: ShNQ 2.07.01-23, 539-band, 38-jadval (shahar; asl matndan); jamoat transporti bekati — 382-band (≤ 400 m; markazda 250, dam olish zonasida 800 — 383-band), metro kirishi 800 m — taxmin. Masofa seksiya markazidan obyekt uchastkasi chegarasigacha piyoda yoʻllar boʻylab; past zichlikdagi hududlar uchun kattaroq radiuslar (MTM 500, dorixona 800 m) hali qoʻllanmagan. 39-jadval (qizil chiziq va turar joygacha masofalar) — keyingi qadamda. OSM Toshkentda toʻliq emas: mavjud bogʻcha yoki maktab koʻrinmasa, «Parsellar» qadamida tegishli funksiyani bering.'))));
  }

  /* ---------- 5-bosqich: hisobot va TEP ---------- */
  /** 11.11: loyiha joyining meʼyorlar toʻplami (core/place: Oʻzbekiston — 'UZ', boshqa — 'intl') */
  /** 11.11: loyiha joyining meʼyorlar toʻplami — qoʻlda tanlangani (settings.normSet), boʻlmasa joy boʻyicha (core/place: Oʻzbekiston — 'UZ', boshqa — 'intl') */
  /** 12.11 (3-bosqich, 3-band): Oʻzbekistonda «Konsepsiya rejimi» — eskiz bosqichi; tekshiruv «koʻrib chiqish», generator ShNQ masofalari bilan cheklanmaydi */
  private conceptRule(r: Result): Result { return this.concept() && r.status === 'fail' ? { ...r, status: 'review', note: `${CONCEPT_NOTE}${r.note ? '\n' + r.note : ''}` } : r; }
  private concept(): boolean { return this.normSet() === 'UZ' && this.store.doc.settings.concept === true; }
  /** generator uchun toʻplam: konsepsiya rejimida — xalqaro andoza geometriyasi (ADG 3F-1, qoʻlda chekinish) */
  /** 19.12.2026 (egasi): UA — binolar DBN masofalari boʻyicha joylashadi (norms/sets dbnSep; core/generator generateUA) */
  private genNorms(): NormSet { return this.concept() ? 'intl' : this.normSet(); }
  private normSet(): NormSet { return projNorm(this.store.doc); }
  /** 14.11 (egasi): ball tanlanmagan boʻlsa — xorijda 6 (seysmik emas, foydalanuvchi oʻzi tanlaydi), Oʻzbekistonga qaytsa — 8 */
  /** 04.12 (sinov 34, 41): joy koʻchsa — stat.uz tumani joydan (aholi tarkibi, shahar toifasi, bozor, 29-jadval hududi).
   *  Faqat viloyat oʻzgarganda yoki tanlangan qiymat viloyat darajasida boʻlsa; tuman nomi mos kelmasa — viloyat kodi. */
  /** 05.12 (qayta sinov N9, egasi: (a) variant): tuman — hujjatni oʻzgartirmasdan, koʻrsatishda joydan. Sozlamada sukut («1726») boʻlsa —
   *  joyning stat.uz tumani (bir marta, joy boʻyicha keshda); topilguncha sozlamadagi. Ogohlantirish va narx shu bilan ishlaydi */
  private dLive: { o: string; code: string | null } | null = null;
  private distLive(): string {
    const doc = this.store.doc, cur = doc.settings.district; if (cur !== '1726') return cur;
    const key = doc.origin.join(',');
    if (this.dLive?.o === key) return this.dLive.code ?? cur;
    this.dLive = { o: key, code: null };
    void (async () => {
      if (placeOf(doc.origin[0], doc.origin[1]).country !== 'UZ' || !(await loadGeo())) return;
      const R = resolve(doc.origin[1], doc.origin[0]); if (!R.inside || !R.reg) return;
      const code = placeCode(R.reg.n, R.dis?.n, doc.origin[0], doc.origin[1]); if (!code || this.dLive?.o !== key) return;   // 09.12 (Q1): shahar/viloyat — aniq chegara
      this.dLive = { o: key, code }; if (code !== cur) { this.renderPanel(); void this.recompute(); }
    })().catch(() => undefined);
    return cur;
  }
  private async syncDistrict(): Promise<void> {
    const doc0 = this.store.doc; if (placeOf(doc0.origin[0], doc0.origin[1]).country !== 'UZ') return;
    if (!(await loadGeo())) return;
    const doc = this.store.doc; if (doc !== doc0 && doc.origin !== doc0.origin) return;
    const R = resolve(doc.origin[1], doc.origin[0]); if (!R.inside || !R.reg) return;
    const code = placeCode(R.reg.n, R.dis?.n, doc.origin[0], doc.origin[1]), cur = doc.settings.district;   // 09.12 (Q1)
    if (!code || code === cur || (code.length === 4 && cur.startsWith(code))) return;
    const sp = seisForDistrict(code);
    this.store.dispatch({ type: 'setSettings', patch: { district: code, ...(sp && !doc.settings.seismicSet ? { seisPlace: seisKey(sp), seismic: sp.b } : {}) } });
    // xabar chiqarilmaydi: joy tanlash paytidagi boshqa xabarlar (masalan, koordinata tizimi) ustiga yozilmasin; hudud — 1-qadamdagi «Aholi yosh tarkibi» roʻyxatida
  }
  private syncSeismic(): void {
    const S = this.store.doc.settings; if (S.seismicSet) return;
    const want = this.normSet() === 'UZ' ? (S.seismic < 7 ? (seisByKey(S.seisPlace) ?? seisForDistrict(S.district))?.b ?? 8 : S.seismic) : this.normSet() === 'UA' ? uaSeis(this.store.doc.origin).ball : 6;   // 20.12: ShNQ ga qaytganda — shaharning oʻz bali; 22.12: UA — ДБН В.1.1-12, дод. А
    if (want !== S.seismic) this.store.dispatch({ type: 'setSettings', patch: { seismic: want } });
  }
  /** 13.11: xonadon rejasi tekshiruvlari (50 binoda ~5 s) — hujjat 0,8 s tinchigach Web Worker da oldindan hisoblanadi;
   *  shunda pastki «Meʼyorlar» soni, reyestr va Maslahatchi asosiy oqimni qotirmaydi */
  private chkW: Worker | null = null;
  private chkTimer = 0;
  private chkBusy = false;
  private schedulePlanChecks(): void {
    if (this.planRuleCache?.doc === this.store.doc || this.chkBusy) return;
    clearTimeout(this.chkTimer);
    this.chkTimer = window.setTimeout(() => void this.primePlanChecks(), 800);
  }
  private async primePlanChecks(): Promise<void> {
    const doc = this.store.doc; if (this.planRuleCache?.doc === doc) return;
    const fh = doc.settings.floorHeight, plans = planApartments(doc);
    const items = plans.flatMap(p => [p, ...this.upParts(p).map(u => u.pl)]).map(pl => ({ k: checkKey(pl, fh), pl, fh })).filter(x => !hasChecks(x.k));
    if (items.length) {
      this.chkBusy = true;
      try {
        this.chkW ??= new Worker(new URL('../workers/checks.worker.ts', import.meta.url), { type: 'module' });
        const w = this.chkW;
        const res = await new Promise<{ k: string; v: ReturnType<typeof sectionChecks> | null }[]>((ok, no) => {
          w.onmessage = e => ok(e.data.res); w.onerror = e => no(e); w.postMessage({ id: 1, items });
        });
        for (const r of res) if (r.v) primeChecks(r.k, r.v);
      } catch { this.chkW?.terminate(); this.chkW = null; return; } finally { this.chkBusy = false; }
    }
    if (this.store.doc !== doc) { this.schedulePlanChecks(); return; }
    this.planRules(); this.renderKpi(); this.telefon?.yangila(); this.planshet?.yangila(true);
  }
  /** light: xonadon rejasi qoidalari qayta hisoblanmaydi — keshda boʻlsa olinadi (pastki qator uchun) */
  private allRules(light = false): Result[] { return abroadRules([...(this.last?.results ?? []), ...(this.insolRule ? [this.insolRule] : []), ...(light ? (this.planRuleCache?.doc === this.store.doc ? this.planRuleCache.rules : []) : this.planRules()), this.ctxRule(), ...this.aptRules, ...(this.svcRule ? [this.svcRule] : []), ...this.gradeRuleRows()], this.normSet(), this.store.doc.settings.normOn).map(r => this.conceptRule(r)).concat(this.last ? siteCondResults(this.last.d, this.store.doc) : [], this.last && this.normSet() === 'UA' ? [...uaResults(this.last.d, this.store.doc), this.pana(this.store.doc, this.ul.data, this.svc.poi?.roads ?? this.ctxRoads())] : []); }
  /**
   * 01.11 (egasi): atrofdagi (OSM) turar joy binolarigacha masofa — ShNQ 2.07.01-23, 79-band, 2-jadval (3 va undan yuqori qavatli)
   * va 6-izoh (koʻp qavatli ↔ yakka uy: ≥ koʻp qavatli bino balandligi). Vazifa: OSM «building» tegi yoki foydalanuvchi belgisi
   * (sahnada atrofdagi binoni oʻng tugma → «Vazifasi»). Belgisiz «yes» binolar — «koʻrib chiqish».
   */
  private ctxRuleCache: { doc: unknown; ctx: unknown; r: Result } | null = null;
  private ctxRule(): Result {
    const doc = this.store.doc, ctx = this.ctxMgr.current;
    if (this.ctxRuleCache && this.ctxRuleCache.doc === doc && this.ctxRuleCache.ctx === ctx) return this.ctxRuleCache.r;
    const base = { id: 'kontekst-79', title: 'Atrofdagi (mavjud) turar joy binolarigacha masofa', source: { doc: 'ShNQ 2.07.01-23', edition: '2023', clause: '79-band, 2-jadval, 6-izoh', verified: true } };
    const done = (r: Result) => { this.ctxRuleCache = { doc, ctx, r }; return r; };
    const fr = frame(doc.origin), proj = doc.buildings.filter(b => b.floors >= 3 && useDef(b.use).res > 0 && !b.gen?.plot && b.use !== 'yakka');   // 02.11: uchastkali past uylar — koʻp kvartirali emas (core/spacing)
    if (!ctx?.osm.buildings.length) return done({ ...base, status: 'na', note: 'Atrof yuklanmagan (Joy va uchastka → «Atrofni yuklash»).' });
    if (!proj.length) return done({ ...base, status: 'na', note: '3 va undan yuqori qavatli turar joy binolari yoʻq.' });
    const rm = new Set(doc.removed ?? []), keep = new Set(doc.keep), inSite = new Set(this.scene.inSite.map(x => x.id));
    const P = proj.map(b => b.footprint.map(fr.toLocal)), cen = P.map(r => centroid(r));
    const near = ctx.osm.buildings.filter(x => !rm.has(x.id) && (!inSite.has(x.id) || keep.has(x.id))).map(x => ({ x, r: x.rings[0].map(fr.toLocal) })).filter(({ r }) => { const c = centroid(r); return cen.some(q => Math.hypot(q[0] - c[0], q[1] - c[1]) < 160); });
    const useOf = (x: { id: number; kind: string }) => ctxUseOf(doc.ctxUse, x);
    const res = near.filter(({ x }) => useOf(x) === 'turar'), unk = near.filter(({ x }) => useOf(x) === null);
    const dmin = (a: XY[], b: XY[]): [number, XY, XY] => { let best: [number, XY, XY] = [Infinity, a[0], b[0]]; const sd = (p: XY, u: XY, v: XY): XY => { const dx = v[0] - u[0], dy = v[1] - u[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / L2)); return [u[0] + dx * t, u[1] + dy * t]; }; for (const [A, B, f] of [[a, b, false], [b, a, true]] as [XY[], XY[], boolean][]) for (const p of A) for (let i = 0; i < B.length; i++) { const q = sd(p, B[i], B[(i + 1) % B.length]), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < best[0]) best = f ? [d, q, p] : [d, p, q]; } return best; };
    type Bad = { bid: string; d: number; need: number; seg: [XY, XY]; why: string };
    const bad: Bad[] = [];
    // 3+ qavatli atrofdagi turar joy — 2-jadval (spacingIssues bilan bir xil hisob)
    const tall = res.filter(({ x }) => Math.round(x.h / 3) >= 3);
    if (tall.length) {
      const pseudo = tall.map(({ x }) => ({ id: `osm:${x.id}`, footprint: x.rings[0], floors: Math.max(1, Math.round(x.h / 3)), nonRes: 0, use: 'turar', ends: Object.fromEntries(x.rings[0].map((_, i) => [i, 'oynali'])) })) as unknown as Project['buildings'];
      const { pairs } = spacingIssues({ ...doc, buildings: [...proj, ...pseudo] });
      for (const p of pairs) {
        const oa = p.a.startsWith('osm:'), ob = p.b.startsWith('osm:'); if (oa === ob || p.kind === 'ustma-ust') continue;
        const bid = oa ? p.b : p.a, cid = oa ? p.a : p.b, br = P[proj.findIndex(b => b.id === bid)], cr = tall.find(t => `osm:${t.x.id}` === cid)?.r; if (!br || !cr) continue;
        const [d, a, q] = dmin(br, cr); bad.push({ bid, d, need: p.need, seg: [q, a], why: p.kind });
      }
    }
    // 6-izoh: koʻp qavatli ↔ yakka (past) uy — ≥ koʻp qavatli bino balandligi
    for (const { x, r } of res.filter(({ x }) => Math.round(x.h / 3) < 3)) proj.forEach((b, i) => {
      const [d, a, q] = dmin(P[i], r), L = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, berk = blankAt(P[i], withPN(projNorm(doc), () => blankEnds(doc, b.id)))([a[0] + (q[0] - a[0]) / L * 0.5, a[1] + (q[1] - a[1]) / L * 0.5]);
      const H = bLevels(doc.settings, b).top * (berk ? 0.5 : 1);   // 22.12: oynasiz uchdan — yarmi (6-izoh)
      if (d < H - 0.5) bad.push({ bid: b.id, d, need: H, seg: [q, a], why: `6-izoh (OSM ${x.id})` });
    });
    const worst = bad.reduce<Bad | null>((w, x) => (!w || x.d / x.need < w.d / w.need ? x : w), null);
    const where = bad.length ? { bids: [...new Set(bad.map(x => x.bid))], segs: bad.map(x => x.seg), need: { segs: bad.map(x => { const [u, v] = x.seg, L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [u, [u[0] + (v[0] - u[0]) / L * x.need, u[1] + (v[1] - u[1]) / L * x.need]] as [XY, XY]; }), labels: bad.map(x => { const [u, v] = x.seg, L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return { at: [u[0] + (v[0] - u[0]) / L * x.need, u[1] + (v[1] - u[1]) / L * x.need] as XY, text: `${String(Math.round(x.d * 10) / 10).replace('.', ',')} → ${String(Math.round(x.need * 10) / 10).replace('.', ',')} m` }; }) } } : undefined;
    const note = `Atrofdagi binolar (160 m ichida): turar joy ${res.length}, vazifasi nomaʼlum ${unk.length}, noturar ${near.length - res.length - unk.length}.` + (worst ? ` Masofa yetmaydi: ${bad.length} ta, eng yaqini ${String(Math.round(worst.d * 10) / 10).replace('.', ',')} m, talab ${String(Math.round(worst.need * 10) / 10).replace('.', ',')} m.` : '') + (unk.length ? ' Vazifasi nomaʼlum binolar: sahnada binoni oʻng tugma bilan bosing → «Vazifasi: turar joy / noturar».' : '') + ' Noturar binolargacha — yongʻinga qarshi masofalar (ShNQ 2.01.02-04) va insolyatsiya (78-band).';
    return done({ ...base, status: bad.length ? 'fail' : unk.length ? 'review' : 'pass', value: bad.length, unit: 'juft', limit: '0', ...(where ? { where } : {}), note });
  }
  /** Seksiya rejalari qoidalari (barcha seksiyalar boʻyicha): koridordan kirish, zinalar soni, koridor uzunligi */
  private planRuleCache: { doc: unknown; rules: Result[] } | null = null;
  /** pogʻonali binoning yuqori qavat rejalari (xonadonlisi) */
  private upParts(p: SecPlan): { f: number; pl: SecPlan }[] { return (p.up ?? []).filter(u => u.layout.apts.length).map(u => ({ f: u.f0 + 1, pl: atFloor(p, u.f0 + 1) })); }
  private planRules(): Result[] {
    const doc = this.store.doc; if (this.planRuleCache?.doc === doc) return this.planRuleCache.rules;
    const plans = planApartments(doc), fh = doc.settings.floorHeight, all = plans.map(p => { const cs = sectionChecks(p, fh);   // pogʻonali bino: yuqori qavatda yiqilgan (yoki «koʻrib chiqish») qoida ham shu seksiyaniki, qavati bilan
      return p.up ? this.upParts(p).reduce((acc, u) => { const c2 = sectionChecks(u.pl, fh); return acc.map(c => { if (c.ok === false) return c; const d = c2.find(x => x.id === c.id && (x.ok === false || x.ok === null && c.ok === true)); return d ? { ...d, value: `${d.value} · ${tf('${n}-qavat', { n: u.f })}` } : c; }); }, cs) : cs; });
    const agg = (id: string): { bad: number; vals: string[]; bids: string[] } => { let bad = 0; const vals: string[] = [], bids: string[] = []; all.forEach((cs, i) => { const c = cs.find(x => x.id === id); if (c && c.ok === false) { bad++; vals.push(`${i + 1}-seksiya: ${c.value}`); bids.push(plans[i].bid); } }); return { bad, vals, bids }; };
    const SHNQ = { doc: 'ShNQ 2.01.02-04', edition: '2004', verified: true };
    const mk = (id: string, chk: string, title: string, source: Result['source'], okNote: string): Result => { const a = agg(chk); return { id, title, source, ...(a.bids.length ? { where: { bids: a.bids } } : {}), status: !plans.length ? 'na' : a.bad ? 'fail' : 'pass', value: plans.length - a.bad, unit: `/ ${plans.length} seksiya`, limit: 'hammasi', note: a.bad ? a.vals.join('; ') : okNote }; };
    if (this.normSet() === 'UA') {   // 19.12: reja tekshiruvlari DBN boʻyicha — sarlavha va manba tekshiruvning oʻzidan (core/planua, liftadj)
      const rules = ['mop', 'corr', 'stairs', 'evac', 'lift-230', 'stairlight'].flatMap((id): Result[] => {
        const c0 = all.flatMap(cs => cs.filter(x => x.id === id))[0]; if (!c0) return [];
        const a = agg(id), rv = all.filter(cs => cs.some(x => x.id === id && x.ok === null)).length, m = /^(ДБН \S+), (.+)$/.exec(c0.source);
        return [{ id: `ua-plan-${id}`, title: c0.title, source: { doc: m ? m[1] : 'Rejalash qoidasi', edition: m ? 'Зм. 1' : '—', clause: m ? `п. ${m[2]}` : c0.source, verified: true }, ...(a.bids.length ? { where: { bids: a.bids } } : {}), status: a.bad ? 'fail' : rv ? 'review' : 'pass', value: plans.length - a.bad - rv, unit: `/ ${plans.length} seksiya`, limit: 'hammasi', note: a.bad ? a.vals.join('; ') : c0.norm }];
      });
      this.planRuleCache = { doc, rules }; return rules;
    }
    const rules = plans.length ? [
      mk('plan-access', 'mop', 'Kvartiralarga kirish — faqat umumiy koridordan', { doc: 'Rejalash qoidasi', clause: 'zina-lift → koridor → kvartira', edition: '—', verified: true }, 'Har seksiya rejasida har kvartira eshigi MOP ga chiqadi, deraza fasadda; boshqa kvartira orqali kirish yoʻq.'),
      mk('plan-stairs', 'stairs', 'Evakuatsiya zinalari soni', { ...SHNQ, clause: '5.13' }, 'Qavatdagi kvartiralar maydoni > 500 m² boʻlgan seksiyalarda 2 ta zina.'),
      mk('plan-corridor', 'len', 'Umumiy koridor uzunligi', { ...SHNQ, clause: '5.25' }, 'Koridorlar ≤ 60 m (uzunrogʻi 2-tur toʻsiq bilan boʻlinadi).'),
      // 05.11: ShNQ 2.08.01-24, 230–231-bandlar — lift shaxtasi yashash xonasiga tutashmaydi (yadro: zina | liftlar | xoll)
      mk('plan-lift', 'lift-230', 'Lift shaxtasi yashash xonasiga tutashmaydi', { doc: 'ShNQ 2.08.01-24', clause: '230–231-bandlar', edition: '2024', verified: true }, 'Lift shaxtalari zina, lift oldi xolli, koridor va texnik xonalar bilan oʻralgan — yashash xonasiga tegmaydi.'),
      // 07.11 (egasi: koridor va zinaga tabiiy yorugʻlik): ShNQ 2.08.01-24, 325, 168-bandlar — zina katagi tashqi devorda derazali;
      // 325, 328-bandlar — yoʻlakli turda umumiy yoʻlak derazasi ≥ 1:16 (seksiya turi — 173-band, TALQIN)
      // izoh — qatʼiy matn (seksiyalar roʻyxati emas: «N-seksiya: …; …» birikmasi tarjimada buziladi); qaysi binolar — sahnada belgilanadi
      { ...mk('plan-stairlight', 'stairlight', 'Zinapoya katagining tabiiy yoritilishi', { doc: 'ShNQ 2.08.01-24', clause: '325, 168-bandlar', edition: '2024', verified: true }, 'Har seksiyada zina katagi tashqi devorga chiqadi — derazali.'), ...(agg('stairlight').bad ? { note: 'Zina katagi tashqi devorga chiqmaydigan (derazasiz) seksiyalar sahnada belgilangan — zinani fasadga chiqaring.' } : {}) },
      { ...mk('plan-corrlight', 'corrlight', 'Umumiy yoʻlakning tabiiy yoritilishi', { doc: 'ShNQ 2.08.01-24', clause: '325, 328, 173, 174-bandlar', edition: '2024', verified: true }, 'Yoʻlakli seksiyalarda yoʻlak derazasi pol yuzasining 1:16 dan kam emas; seksiya turida derazasiz xollga ruxsat (173-band).'), ...(agg('corrlight').bad ? { note: 'Yoʻlakli seksiyalarda (eshikdan zinagacha > 12 m) yoʻlak derazasi pol yuzasining 1:16 dan kam — seksiyalar sahnada belgilangan.' } : {}) },
      (() => { const rv: string[] = [], bids: string[] = []; all.forEach((cs, i) => { const c = cs.find(x => x.id === 'zina-amaliyot'); if (c && c.ok === null) { rv.push(`${i + 1}-seksiya: ${c.value}`); bids.push(plans[i].bid); } });
        return { id: 'plan-stair-bed', title: 'Zinapoya katagi yotoqxonaga tutashmaydi', source: { doc: 'Rejalash qoidasi', clause: 'AMALIYOT (shovqin; SHNQ 2.01.08-24 papkada yoʻq)', edition: '—', verified: false }, ...(bids.length ? { where: { bids } } : {}), status: rv.length ? 'review' : 'pass', value: plans.length - rv.length, unit: `/ ${plans.length} seksiya`, limit: 'hammasi', note: rv.length ? rv.join('; ') : 'Yotoqxonalar zinapoya katagiga tutashmaydi.' } as Result; })(),
    ] : [];
    this.planRuleCache = { doc, rules }; return rules;
  }
  private tep() {
    const doc = this.store.doc, d = this.last?.d; if (!d) return [];
    const demo = this.scene.inSite.length ? this.demolition() : null, st = this.apt.stats;
    const cr = this.scene.inSite.length ? this.comp() : null;
    return tepRows(d, doc, demo, { ...(cr ? { comp: cr, regime: doc.settings.comp.regime, priceSource: doc.settings.comp.priceSource } : {}), ...(st ? { apts: st.apts, aptOk: st.bothOk } : {}), ...(this.svc.res ? { svc: this.svc.res.map(r => ({ name: svcDef(r.kind).name, r: r.r, share: r.share })) } : {}) });
  }
  private reportNotes(): string[] {
    const s = this.store.doc.settings;
    return [
      this.normSet() === 'UA' ? `Aholi = xonadonlar soni × ${String(UA_HOUSEHOLD).replace('.', ',')} kishi (ДБН Б.2.2-12:2019, п. 6.1.5, 6.1.15); netto = turar joy GFA × ${s.netToGross}.` : `Aholi = kvartiralar netto maydoni ÷ ${s.m2PerPerson} m²/kishi; netto = turar joy GFA × ${s.netToGross}.`,
      JOBS_NOTE,
      `Avtoturargoh talabi kvartiralar soniga koʻra (${this.last?.d.aptSource === 'sxema' ? 'kvartira sxemasidan' : `oʻrtacha ${s.aptNet} m² taxmin`}), yer osti/stilobat parkovka — 30 m²/joy brutto (taxmin).`,
      'Mavjud binolar va koʻchalar — OpenStreetMap; balandligi yoʻqlari dogʻ maydoni va turi boʻyicha taxmin qilingan.',
      ...(this.apt.stats ? ['Kvartiralar — fasad modullari (3,3 m) boʻyicha sxema; yashash xonalari eng yaxshi derazalarda (optimistik), balkon soyasi hisobga olinmagan.'] : []),
      ...(this.svc.res ? ['Xizmat radiuslari piyoda yoʻllari boʻylab; OSM obyektlari toʻliq emas — qamrov pastki baho.'] : []),
      ...(this.normSet() === 'UZ' && this.scene.inSite.some(x => !new Set(this.store.doc.keep).has(x.id)) ? [`Koʻchirish xarajati — dastlabki baho (${this.store.doc.settings.comp.regime === 'orq1149' ? 'OʻRQ-1149, 40–42-moddalar: noqulaylik 12 %, foyda 2 yil' : 'OʻRQ-781, 23–25-moddalar: noqulaylik 5 %, foyda 1 yil'}); bozor qiymati — ${this.store.doc.settings.comp.priceSource || 'kiritilgan narx'}; baholovchi xulosasi emas (OʻRQ-781, 29-modda).`] : []),
      'Shamol (agar hisoblangan boʻlsa) — 2D LBM, Lawson mezoni xalqaro amaliyotdan; Oʻzbekiston meʼyori emas.',
    ];
  }
  private openReport(): void {
    const w = window.open('', '_blank'); if (!w) { toast('Brauzer yangi oynani bloklayapti — ruxsat bering'); return; }
    const shots = this.scene.drawingShot(() => this.scene.captureViews(this.store.doc));   // 04.11: hisobot rasmlari — sahnaning ish holatisiz
    const ctx = this.sheetCtx(), doc = this.store.doc, so = (kind: SheetKind) => ({ ...SHEET_DEFAULT, kind, paper: 'A4' as const, show: { ...SHEET_DEFAULT.show, title: false } });
    const sheets = doc.site || doc.buildings.length ? (['bosh', 'zona'] as SheetKind[]).map(k => { const r = sheetSvg(doc, ctx, so(k)); return { name: `${tr(k === 'bosh' ? 'Bosh reja' : 'Zonalash')}, M 1:${r.scale}`, svg: r.svg }; }) : [];
    w.document.open(); w.document.write(reportHtml(doc, shots, this.tep(), this.allRules(), this.reportNotes(), sheets)); w.document.close();
  }
  private tepXlsx(): Uint8Array {
    const doc = this.store.doc, tep = this.tep(), rules = this.allRules();
    const ST: Record<string, string> = { pass: 'mos', fail: 'mos emas', review: 'koʻrib chiqish', na: 'baholanmadi' };
    const sheets: Sheet[] = [
      { name: 'TEP', widths: [16, 52, 12, 16, 46], rows: [['Guruh', 'Koʻrsatkich', 'Birlik', 'Qiymat', 'Izoh'], ...tep.map(r => [r.g, r.name, r.unit, typeof r.v === 'number' ? Math.round(r.v * 100) / 100 : r.v, r.note ?? ''])] },
      { name: 'Binolar', widths: [5, 26, 12, 10, 14, 18, 12, 12, 12], rows: [BUILDING_HEAD, ...buildingRows(doc)] },
      { name: 'Reyestr', widths: [44, 34, 14, 16, 14, 70], rows: [['Talab', 'Manba', 'Qiymat', 'Meʼyor', 'Natija', 'Izoh'], ...rules.map(r => [r.title, `${r.source.doc}, ${r.source.clause}`, r.value != null ? Math.round(r.value * 100) / 100 : '', r.limit ? `${r.limit} ${r.unit ?? ''}` : '', ST[r.status], r.note ?? ''])] },
      { name: 'Maʼlumot', widths: [30, 60], rows: [['Maydon', 'Qiymat'], ['Loyiha', doc.name], ['Sana', new Date().toLocaleDateString('ru-RU')], ['Markaz (kenglik, uzunlik)', `${doc.origin[1].toFixed(6)}, ${doc.origin[0].toFixed(6)}`], ['Qavat balandligi, m', doc.settings.floorHeight], this.normSet() === 'UA' ? ['Kishi / xonadon', UA_HOUSEHOLD] : ['Taʼminot, m²/kishi', doc.settings.m2PerPerson], ...this.reportNotes().map((n, i) => [`Taxmin ${i + 1}`, n])] },
    ];
    // 04.12: smeta varagʻi (Oʻzbekiston meʼyorlari toʻplamida, hajm boʻlsa) — soʻm va $, manba va sana bilan
    const ce = this.costSheetIn();
    // 08.12: TIA rejimida — bitta «TIA» varagʻi (6 satr, tushum, natija) va SWOT; batafsil smeta, moliya va sezgirlik — «Batafsil» rejimida
    if (ce && !('err' in ce) && this.tiaMode()) { const ti = this.tiaIn(); if (ti && !('err' in ti)) { const x = tiaXlsxRows(ti.t, ti.f, ce.rate); sheets.splice(1, 0, { name: 'TIK', widths: [52, 18, 18, 18, 14, 10], rows: x.rows, bold: x.bold }); }
      const sw = this.swotIn(); if (sw && !('err' in sw)) { const z = swotXlsxRows(sw); sheets.splice(2, 0, { name: 'SWOT', widths: [26, 90, 30, 46], rows: z.rows, bold: z.bold }); } }
    else if (ce && !('err' in ce)) { const x = costXlsxRows(ce); sheets.splice(1, 0, { name: 'Smeta', widths: [52, 20, 12, 16, 16, 18, 18, 18, 14, 7, 60, 10], rows: x.rows, bold: x.bold });
      const fe = this.feasIn(); if (fe && !('err' in fe)) { const y = feasXlsxRows(fe, ce.rate); const se = this.sensIn(); if (se && !('err' in se)) y.rows.push(...sensXlsxRows(se));
        const sw = this.swotIn(); if (sw && !('err' in sw)) { const z = swotXlsxRows(sw); sheets.splice(3, 0, { name: 'SWOT', widths: [26, 90, 30, 46], rows: z.rows, bold: z.bold }); } sheets.splice(2, 0, { name: 'Moliya', widths: [52, 14, 12, 16, 16, 18, 18, 18, 14, 7, 60], rows: y.rows, bold: y.bold }); } }
    // 14.12 (egasi: «excel ham oʻzbekchada chiqyapti»): varaq nomlari va matnli kataklar — interfeys tilida (lugʻatda boʻlsa); raqamlar oʻzgarmaydi
    if (getLang() !== 'uz') { const T = (v: string) => { const x = tr(v); return x !== v ? x : /^Taxmin (\d+)$/.test(v) ? tf('Taxmin ${i + 1}', { 'i + 1': v.slice(7) }) : v; };
      for (const sh of sheets) { sh.name = T(sh.name).slice(0, 31); sh.rows = sh.rows.map(r => r.map(c => (typeof c === 'string' && c ? T(c) : c))); } }
    return toXlsx(sheets);
  }

  /* ---------- 3-bosqich: hajmlar va seksiya generatori ---------- */
  private gen: GenParams = { ...DEFAULT_GEN };
  private genNotes: string[] = [];
  private genFar: number | null = null;

  /** Kvartal uchun barqaror guruh id si: zona belgisi (yoʻq boʻlsa — yaratiladi) */
  private blockLabel(i: number): ZoneLabel | null {
    const b = this.plan().blocks[i]; if (!b) return null;
    const fr = frame(this.store.doc.origin);
    return this.store.doc.zones.find(z => z.id === b.labelId) ?? { id: uid('z_'), at: fr.toGeo(b.centroid), use: b.use };
  }

  /**
   * Generatsiya toʻsiqlari (mahalliy metr): saqlanadigan mavjud binolar, qoʻlda chizilgan binolar va boshqa guruhlarning
   * avtomatik binolari (shu hududda almashtiriladiganlaridan tashqari) — ustiga qurilmaydi, masofa saqlanadi.
   */
  private genObstacles(grp: string, area: XY[]): Obstacle3[] {
    const doc = this.store.doc, fr = frame(doc.origin), keep = new Set(doc.keep);
    const gone = new Set(staleGen(doc, grp, area, []).bids);
    const out: Obstacle3[] = this.scene.inSite.filter(x => keep.has(x.id)).map(x => ({ ring: x.rings[0], h: x.h }));
    const uaEnds = this.genNorms() === 'UA' ? withPN('UA', () => endStates(doc)) : undefined;
    for (const b of doc.buildings) {
      if (b.gen?.grp === grp || gone.has(b.id)) continue;
      const residential = useDef(b.use).res > 0 && b.nonRes < b.floors;
      const ua = uaEnds && b.use !== 'yakka' && !['uy','taunhaus'].includes(b.gen?.kind ?? '') ?
        { floors: b.floors + (b.z0 ?? 0), residential, blind: uaEnds.get(b.id)?.filter(e=>!e.win).map(e=>e.k) } : {};
      out.push({ ring: b.footprint.map(fr.toLocal), h: bLevels(doc.settings, b).top, ...ua });
    }
    // 04.11 (egasi): ELU muhofaza zonasi kvartalda qoladi (koʻkalam, yoʻl), lekin bino qoʻyilmaydi — VMQ 1050, 15 «ж»
    if (doc.limits?.length) { const z = limitZones(doc); for (const p of [...z.elu, ...z.yopiq]) out.push({ ring: p[0], h: 0, gap: 0 }); }   // 23.12: usti yopilgan suv ham
    // 23.12: uchastkadan tashqaridagi mavjud binolar — ≥ 6 m; balandlikka bogʻliq masofa chekinishda (nbrSetbacks) va meʼyorga moslashda (normfix)
    if (this.genNorms() === 'UZ') { const ins = new Set(this.scene.inSite.map(x => x.id)); for (const n of doc.nbrs ?? []) if (!ins.has(n.id)) out.push({ ring: n.ring.map(fr.toLocal), h: 0 }); }
    return out;
  }

  /** 31.10 (egasi): meʼyorga moslash — «Tuzat» tugmalari */
  /** 06.11 (c58): qoidani berilgan hujjatda baholash (fix simulyatsiyasi uchun) */
  private evalRule(id: string, doc: Project, d?: ReturnType<typeof deriveMemo>): Result | null {
    const r = RULES.find(x => x.id === id); if (!r) return null;
    return { id: r.id, title: r.title, source: r.source, ...r.evaluate(d ?? deriveMemo(doc), doc) } as Result;
  }
  /** 06.11 (c58): qoida «mos» boʻlguncha buzuvchilar ichidan eng baland binoning turar qavatini bittadan kamaytirish (≥ 3 qavat, stilobat emas) */
  private shrinkFloors(rid: string, ids?: (d: Project) => string[]): { ch: { id: string; floors: number }[]; drop: number; left: boolean } {
    const doc0 = this.store.doc, f0 = new Map(doc0.buildings.map(b => [b.id, b.floors])); let bs = doc0.buildings, left = true;
    const d0 = deriveMemo(doc0);   // hovli-79-3, seismic-height, spacing-79 Derived dan foydalanmaydi — har qadamda qayta hisoblanmaydi
    for (let it = 0; it < 300; it++) {
      const cur = { ...doc0, buildings: bs };
      let want: Set<string>;
      if (ids) { want = new Set(ids(cur)); if (!want.size) { left = false; break; } }
      else { const r = this.evalRule(rid, cur, d0); if (!r || r.status !== 'fail') { left = false; break; } want = new Set(r.where?.bids ?? []); }
      const cand = bs.filter(b => want.has(b.id) && b.gen?.kind !== 'stilobat' && b.floors - 1 >= Math.min(f0.get(b.id) ?? b.floors, 3) && b.floors - 1 > (b.nonRes ?? 0) && !this.qulfli(b));
      if (!cand.length) break;
      const top = cand.reduce((a, b) => (bLevels(cur.settings, b).top > bLevels(cur.settings, a).top ? b : a));
      bs = bs.map(b => (b.id === top.id ? { ...b, floors: b.floors - 1 } : b));
    }
    const ch = bs.filter(b => b.floors !== f0.get(b.id)).map(b => ({ id: b.id, floors: b.floors }));
    return { ch, drop: ch.reduce((t, x) => t + (f0.get(x.id)! - x.floors), 0), left };
  }
  private applyFix(id: FixId): void {
    const doc = this.store.doc, fr = frame(doc.origin);
    if (id === 'seismic-joint') {
      const sys = doc.settings.construct ?? 'monolit', ball = doc.settings.seismic;
      const ok = (c: ReturnType<typeof checkBlock>) => c.lenOk && c.projOk;
      const bad = doc.buildings.filter(b => { if (b.joint) return false; const r = b.footprint.map(fr.toLocal); return !ok(checkBlock(r, sys, ball, false, {}, this.normSet())) && ok(checkBlock(r, sys, ball, true, jointOpt(b, doc.buildings, fr.toLocal, sys), this.normSet())); });
      this.run(() => { for (const b of bad) this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { joint: true } }); });
      toast(bad.length ? tf('${n} ta binoga antiseysmik chok qoʻyildi', { n: bad.length }) : tr('Chok bilan tuzatiladigan bino topilmadi — uzunlikni kamaytirib qayta generatsiya qiling'));
    } else if (id === 'floors-down') {
      // zichlik (84-band) va uy-joy fondi (82-band) — qaysi biri qattiqroq; turar qavatlar mutanosib kamayadi
      const d = deriveMemo(doc), f = Math.min(d.density > 400 ? 400 / d.density : 1, d.housingDensity > 7500 ? 7500 / d.housingDensity : 1) * 0.99;
      if (f >= 1) return;
      const ch = doc.buildings.filter(b => useDef(b.use).res > 0 && b.floors - b.nonRes > 1).map(b => { const rf = b.floors - b.nonRes, nr = Math.max(1, Math.floor(rf * f)); return { b, floors: b.nonRes + nr }; }).filter(x => x.floors < x.b.floors);
      this.run(() => { for (const x of ch) this.store.dispatch({ type: 'updateBuilding', id: x.b.id, patch: { floors: x.floors } }); });
      toast(tf('${n} ta binoning turar qavatlari kamaytirildi (≈ ${p} %)', { n: ch.length, p: Math.round((1 - f) * 100) }));
    } else if (id === 'pv-50') {
      // 07.12: SanQvaN 0102-25, 116-band — boʻsh qismning 50 % i quyosh panellariga
      const ids = new Set(pvNeed(doc).filter(r => !r.ok).map(r => r.bid));
      this.run(() => { for (const b of doc.buildings) if (ids.has(b.id)) this.store.dispatch({ type: 'styleBuildings', ids: [b.id], roofUse: withPvMin(roofUseOf(b)) }); });
      toast(tf('${n} ta binoda quyosh panellari — boʻsh qismning 50 % i', { n: ids.size }));
    } else if (id === 'parapet') {
      // 07.12: toʻsiq yetmagan tekis tomlarga 1,2 m parapet (ShNQ 2.03.10-24, 65, 68-bandlar)
      const ids = roofFence(doc).filter(r => (r.status === 'fail' || r.status === 'review') && r.need > 0).map(r => r.id);
      this.run(() => { for (const id2 of ids) this.store.dispatch({ type: 'updateBuilding', id: id2, patch: { parapet: Math.max(1.2, doc.buildings.find(b => b.id === id2)!.parapet ?? 0) } }); });
      toast(ids.length ? tf('${n} ta binoga 1,2 m parapet qoʻyildi', { n: ids.length }) : tr('Tekis tomli bino topilmadi — qiya tomda karniz toʻsigʻi yoki anker tizimi'));
    } else if (id === 'yards-on') {
      this.run(() => this.store.dispatch({ type: 'setSettings', patch: { yards: true } }));
      toast(tr('Hovlilar obodonlashtirildi'));
    } else if (id === 'street-clear') {
      const ids = this.last?.d.streetOverlap.map(x => x.bid) ?? [];
      const moves = ids.map(id2 => ({ id: id2, m: this.outOfStreet(id2) })).filter(x => x.m);
      this.run(() => { for (const x of moves) this.store.dispatch({ type: 'updateBuilding', id: x.id, patch: { footprint: x.m!.footprint } }); });
      toast(tf('${n} ta bino koʻchadan chiqarildi', { n: moves.length }));
    } else if (id === 'szz-belt') {
      // 06.11: bekor qilingan SanPiN 0350-17, 2.19 (AMALIYOT, sozlama bilan yoqiladi) — turar joy tomonidagi SMZ tasmasi «Himoya koʻkalamzorligi» parseli qilib ajratiladi; binolar oʻchirilmaydi
      const bad = szzBelt(doc).filter(x => x.miss > Math.max(50, 0.02 * x.area)), miss = bad.flatMap(x => x.missRings);
      if (!miss.length) return;
      const plan = this.plan(), seen = new Set<number>(); let n = 0;
      const hits = (rings: XY[][]) => miss.some(m => { try { return polygonClipping.intersection([rings[0].map(p => [p[0], p[1]] as [number, number])], m.map(r => r.map(p => [p[0], p[1]] as [number, number]))).length > 0; } catch { return false; } });
      this.run(() => {
        for (const b of plan.blocks) {
          if (seen.has(b.blockKey) || b.use === 'himoya' || !hits(b.rings)) continue; seen.add(b.blockKey);
          const bp = this.blockParcels(b); if (!bp) continue;
          const next: { id: string; rings: XY[][]; use: Use }[] = []; let ch = false;
          for (const p of bp.list) {
            if (p.use === 'himoya' || !hits(p.rings)) { next.push(p); continue; }
            const sp = splitByZones(p.rings, miss);
            if (sp) { next.push(...sp.inside.map(rr => ({ id: uid('pc_'), rings: rr, use: 'himoya' as Use })), ...sp.outside.map(rr => ({ id: uid('pc_'), rings: rr, use: p.use }))); ch = true; n += sp.inside.length; }
            else { next.push({ ...p, use: 'himoya' }); ch = true; n++; }
          }
          if (ch) this.store.dispatch({ type: 'setParcels', block: bp.lab.id, label: bp.lab, parcels: next.map(p => ({ id: p.id, rings: p.rings.map(r => r.map(fr.toGeo)), use: p.use })) });
        }
      });
      const inBelt = doc.buildings.filter(b => hits([b.footprint.map(fr.toLocal)])).length;
      this.selBlock = null; this.scene.selectBlock(null);
      toast(tf('${n} ta daraxt-buta tasmasi parseli ajratildi (AMALIYOT: bekor qilingan SanPiN 0350-17, 2.19)', { n }) + (inBelt ? ' ' + tf('Tasmaga ${m} ta bino tushadi — ularni koʻchiring yoki olib tashlang.', { m: inBelt }) : ''));
    } else if (id === 'park-30') {
      // 06.11 (c55): ShNQ 2.07.01-23, 418-band, 30-jadval — ochiq avtoturargohning masofani buzayotgan joylari olib tashlanadi
      const plan = computePlan(doc), gs = doc.garages.filter(g => g.kind === 'yer_usti' && !g.truck && (g.stalls?.length ?? 0) > 0);
      let cut = 0, left = 0;
      this.run(() => {
        for (const g of gs) {
          const st = g.stalls!.map(q => q.map(fr.toLocal));
          const obs: T30Obs[] = [
            ...doc.buildings.filter(b => b.use !== 'avtoturargoh').map(b => ({ ring: b.footprint.map(fr.toLocal), use: b.use, res: useDef(b.use).res > 0 })),
            ...plan.blocks.filter(k => k.use === 'maktab' || k.use === 'mtm' || k.use === 'sport').map(k => ({ ring: k.rings[0], use: k.use, res: false, terr: true })),
          ];
          const keep = trimT30(st, obs, this.normSet() === 'UA'); if (keep.length === st.length) continue;
          // 22.12: kirish yoʻli bor reja (core/yardfit) qayta hisoblanadi, joylar hozirgidan koʻpaymaydi — yoʻl va halqalar butun qoladi
          const P = g.drive ? sizeGarage(doc, g, { A: g.ring.map(fr.toLocal), levels: 1, fit: g.need != null, most: st.length })?.patch : null;
          if (P) { cut += st.length - P.spaces!; left += P.spaces!; this.store.dispatch({ type: 'updateGarage', id: g.id, patch: P }); continue; }
          const kept = keep.map(i => st[i]), ais = (g.aisles ?? []).map(q => q.map(fr.toLocal)).filter(a => kept.some(q => ringDist(q, a) < 1));
          cut += st.length - keep.length; left += keep.length;
          this.store.dispatch({ type: 'updateGarage', id: g.id, patch: { stalls: kept.map(q => q.map(fr.toGeo)), aisles: ais.map(q => q.map(fr.toGeo)), spaces: keep.length } });
        }
      });
      toast(cut ? tf('30-jadval: ${n} ta joy olib tashlandi, ${m} ta qoldi — yetishmagan joylar 29-jadval qoidasida (yer osti yoki koʻp qavatli avtoturargoh)', { n: cut, m: left }) : tr('Olib tashlanadigan joy topilmadi — masofani binolarni surib tuzating'));
    } else if (id === 'play-ug') {
      // 05.11: ShNQ 2.07.01-23, 92-band — yer usti avtoturargohlarini yer osti qilish: hovli boʻshaydi, maydonchalar uning tomida
      const gs = doc.garages.filter(g => g.kind === 'yer_usti' && !g.truck && (g.stalls?.length ?? 0) > 0);
      // 22.12: joylar va rampa yer osti sathi uchun qayta hisoblanadi (yer usti rejasida rampa yoʻq edi); reja chiqmasa — yer ustida qoladi
      const plans = gs.map(g => ({ g, P: sizeGarage(doc, { ...g, kind: 'yer_osti' }, { A: g.ring.map(fr.toLocal), levels: 1, fit: this.genNorms() !== 'intl' })?.patch })).filter(x => x.P);
      if (gs.length && !plans.length) { toast(tr('Garaj rejasi chiqmadi: rampa va joylar bu konturga sigʻmaydi, avvalgi reja oʻzgarmadi')); return; }
      this.run(() => this.store.batch(() => { for (const { g, P } of plans) this.store.dispatch({ type: 'updateGarage', id: g.id, patch: { kind: 'yer_osti', ...P } }); }));
      toast(tf('${n} ta avtoturargoh yer ostiga oʻtkazildi', { n: plans.length }));
    } else if (id === 'dead-end') {
      const miss = deadEnds(doc).filter(e => !e.has);
      this.run(() => { for (const e of miss) { const st = this.store.doc.streets.find(x => x.id === e.sid); if (!st) continue; this.store.dispatch({ type: 'updateStreet', id: st.id, patch: { ends: { ...(st.ends ?? {}), [e.end]: 'aylana' } } }); } });
      toast(tf('${n} ta berk uchga burilish maydonchasi qoʻyildi', { n: miss.length }));
    } else if (id === 'podium-joint') {
      const pods = doc.buildings.filter(b => isPodium(b) && !b.joint);
      this.run(() => { for (const b of pods) this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { joint: true } }); });
      toast(tf('${n} ta stilobatga choklar sxemasi qoʻyildi', { n: pods.length }));
    } else if (id === 'hovli-floors' || id === 'seismic-floors' || id === 'spacing-floors') {
      // 06.11 (c58): qavatlarni kamaytirish — qoida «mos» boʻlguncha eng baland buzuvchi bino bittadan pasaytiriladi; binolar oʻchirilmaydi
      const rid = id === 'hovli-floors' ? 'hovli-79-3' : id === 'seismic-floors' ? 'seismic-height' : 'spacing-79';
      const r = this.shrinkFloors(rid, id === 'spacing-floors' ? spacingBadIds : undefined);
      this.run(() => { for (const x of r.ch) this.store.dispatch({ type: 'updateBuilding', id: x.id, patch: { floors: x.floors } }); });
      toast(r.ch.length ? tf('${n} ta binoning qavatlari kamaytirildi (jami −${k} qavat)', { n: r.ch.length, k: r.drop }) + (r.left ? ' · ' + tr('Qoida hali bajarilmadi — qolganini qoʻlda tuzating.') : '') : tr('Qavatni kamaytirish bilan tuzatib boʻlmaydi — binolarni suring yoki qayta generatsiya qiling.'));
    } else if (id === 'redline-move') {
      // 06.11 (c58): 79-band, 2-jadval (H × 0,25) — bino koʻchadan ichkariga suriladi; qavat va shakl oʻzgarmaydi
      const moves = new Map<string, XY>(); let cur = doc;
      for (let it = 0; it < 3; it++) {
        const r = this.evalRule('redline-79', cur); const w = r?.where; if (!r || r.status !== 'fail' || !w?.bids || !w.segs || !w.need?.segs) break;
        w.bids.forEach((bid, i) => { const sg = w.segs![i], ns = w.need!.segs![i]; if (!sg || !ns) return; const dx = sg[0][0] - sg[1][0], dy = sg[0][1] - sg[1][1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
          const mv: XY = [ns[1][0] - sg[0][0] + ux * 0.3, ns[1][1] - sg[0][1] + uy * 0.3], o = moves.get(bid) ?? [0, 0]; moves.set(bid, [o[0] + mv[0], o[1] + mv[1]]); });
        cur = { ...doc, buildings: doc.buildings.map(b => { const m = moves.get(b.id); return m ? { ...b, footprint: b.footprint.map(p => { const q = fr.toLocal(p); return fr.toGeo([q[0] + m[0], q[1] + m[1]]); }) } : b; }) };
      }
      const ch = cur.buildings.filter(b => moves.has(b.id));
      this.run(() => { for (const b of ch) this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { footprint: b.footprint } }); });
      toast(tf('${n} ta bino qizil chiziqdan surildi', { n: ch.length }) + ' · ' + tr('Qoʻshni binolar bilan masofani tekshiring.'));
    } else if (id === 'mtm') {
      const d = deriveMemo(doc), need = Math.ceil(d.population * 0.07) - d.mtmCap; if (need <= 0) return;
      const cand = doc.buildings.filter(b => !b.mtm && useDef(b.use).res > 0 && b.floors >= 3 && !['uy', 'taunhaus', 'villa', 'stilobat'].includes(b.gen?.kind ?? '')).map(b => ({ b, n: builtInMtm(area(b.footprint.map(fr.toLocal))) })).filter(x => x.n >= 15).sort((p, q) => q.n - p.n);
      let got = 0; const pick: typeof cand = []; for (const x of cand) { if (got >= need) break; pick.push(x); got += x.n; }
      this.run(() => { for (const { b } of pick) this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { mtm: true, nonRes: Math.max(1, b.nonRes) } }); });
      toast(tf('${n} ta binoning 1-qavatiga MTM — ≈ ${m} oʻrin', { n: pick.length, m: got }) + (got < need ? ' · ' + tf('yana ${k} oʻrin yetishmaydi — MTM parseli kerak', { k: need - got }) : ''));
    } else {
      void useHeavy('gen').then(ok => {
        if (!ok) return; const plan = this.plan(); let n = 0; const d0 = deriveMemo(this.store.doc);
        this.genBatch(() => { for (let i = 0; i < plan.blocks.length; i++) { const b = plan.blocks[i]; if (useDef(b.use).res <= 0 || isSocial(b.use) || !this.savedGen(i)) continue; try { if (this.generateBlock(i, true, { parking: 'yer_osti', parkNorm: true })) n++; } catch (e) { console.error(e); } } });
        // 04.12 (sinov 27-band): kvartallar qayta quriladi — hovlidagi yer usti turargoh boʻshagani uchun GFA va zichlik oʻzgarishi mumkin; foydalanuvchiga aytiladi
        const d1 = deriveMemo(this.store.doc), dg = Math.round(d1.gfa - d0.gfa);
        toast(n ? tf('${n} ta kvartalga yer osti avtoturargoh qoʻshildi (sathlar — meʼyor boʻyicha)', { n }) + (Math.abs(dg) > 0.02 * Math.max(1, d0.gfa) ? ' · ' + tf('kvartallar qayta qurildi: GFA ${a} → ${b} m² — zichlikni meʼyorlarda tekshiring', { a: Math.round(d0.gfa).toLocaleString('ru-RU'), b: Math.round(d1.gfa).toLocaleString('ru-RU') }) : '') : tr('Generatsiya qilingan turar joy kvartali yoʻq'));
      });
    }
    this.renderKpi();
  }
  /** 04.11 (Murad Buildings sinovi, 3-band): «Hammasi» — sukut boʻyicha hamma dahalar paneldagi sozlamalar bilan qayta quriladi;
   *  «har daha oʻz sozlamasi bilan» — «Qoʻshimcha» dagi kalit (oldingi xatti-harakat) */
  /** 04.12 (sinov 25): «Hamma dahalarga» paytida har daha izohlari (oxirgi daha — masalan 0,02 ga parcha — izohi va «UMN 0,00» panelda qolib ketardi) */
  private genAllNotes: string[] | null = null;
  private allOwn = (() => { try { return localStorage.getItem('mr-all-own') === '1'; } catch { return false; } })();
  /** 18.11 (T0): «Boshqa variant» holati daha guruhi boʻyicha — parametrlar kaliti (variantsiz), bepul ishlatilgani, koʻrilgan joylashuvlar imzosi */
  private varSt = new Map<string, { key: string; used: number; seen: Set<string> }>();
  private varKey(i: number): { grp: string; key: string } | null {
    const b = this.plan().blocks[i], lab = this.blockLabel(i); if (!b || !lab) return null;
    const { variant: _v, ...g } = this.gen;
    // ijtimoiy obyekt (maktab, MTM, poliklinika) — oʻz parametrlari (modul, qavat, maydon, korpus)
    return { grp: b.parcelId ?? lab.id, key: JSON.stringify(isSocial(b.use) ? [b.use, this.socMod, this.socFloors, this.socM2, this.socBW, this.socBL] : g) };
  }
  /** shu daha va parametrlarda qolgan bepul variantlar; daha hali generatsiya qilinmagan boʻlsa — null */
  private variantsLeft(i: number): number | null {
    const k = this.varKey(i); if (!k || !this.store.doc.buildings.some(b => b.gen?.grp === k.grp)) return null;
    const st = this.varSt.get(k.grp); return Math.max(0, VARIANT_FREE - (st && st.key === k.key ? st.used : 0));
  }
  /** «Boshqa variant» tugmasi (turar joy va ijtimoiy obyektlar uchun bitta) — burchakda qolgan bepul variantlar soni */
  private nextBtn(): HTMLElement {
    const left = this.selBlock != null ? this.variantsLeft(this.selBlock) : null;
    return h('button', { class: 'btn btn-lg icon-btn', id: 'genNext', disabled: this.selBlock == null, title: left != null ? tf('Boshqa variant — yana ${k} ta bepul', { k: left }) : tr('Boshqa variant'), 'aria-label': tr('Boshqa variant'), 'data-v': String(this.gen.variant ?? 0),
      onclick: () => { const i = this.selBlock; if (i != null) void this.nextVariant(i); } },
      svgIcon('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>'), left != null ? h('small', { class: 'gen-left' }, String(left)) : '');
  }
  private async nextVariant(i: number): Promise<void> {
    const k = this.varKey(i); if (!k) return;
    const hasGen = this.store.doc.buildings.some(b => b.gen?.grp === k.grp);
    let st = this.varSt.get(k.grp);
    if (!st || st.key !== k.key) { st = { key: k.key, used: 0, seen: new Set() }; this.varSt.set(k.grp, st); }
    // birinchi generatsiya yoki bepul variantlar tugagan — oddiy generatsiya kabi (tanga / bepul generatsiya); keyin yana VARIANT_FREE ta bepul
    if (!hasGen || st.used >= VARIANT_FREE) {
      if (hasGen) toast(tr('Bepul variantlar tugadi — keyingisi generatsiya sifatida hisoblanadi'));
      if (!await useHeavy('gen')) return;
      st.used = 0;
    }
    const S = st;
    // hozirgi joylashuv imzosi (hujjat oʻzgarmaydi) — birinchi bosishda xuddi shu natija qaytmasin
    if (!S.seen.size && hasGen) this.generateBlock(i, true, {}, false, sig => { S.seen.add(sig); return true; });
    let v = this.gen.variant ?? 0, n = -1;
    // takror joylashuv dispatch qilinmaydi (skip); topilgani va meʼyoriy tuzatish — bitta amal, sahna bir marta yangilanadi
    this.genBatch(() => {
      for (let t = 0; t < 8 && n < 0; t++) { v++; this.gen = { ...this.gen, variant: v }; n = this.generateBlock(i, true, {}, false, sig => { if (S.seen.has(sig)) return true; S.seen.add(sig); return false; }); }
      if (n >= 0) { const fx = this.repairNorms(new Set([k.grp])); if (fx.length) this.genNotes = [...this.genNotes, ...fx]; }
    });
    if (n < 0) { toast(tr('Bu dahada boshqa joylashuv sigʻmadi — tipologiya, qavat yoki chekinishni oʻzgartirib koʻring')); this.renderPanel(); return; }
    if (hasGen) S.used++;
    toast(tf('Variant ${v} · yana ${k} ta bepul', { v, k: Math.max(0, VARIANT_FREE - S.used) }));
    this.renderPanel();
  }

  /** 18.11 (T0): bitta generatsiya — bitta amal (Store.batch): dispatch, kirishlar va meʼyoriy tuzatish sahnani bir marta qayta quradi.
   *  skip(sig) true boʻlsa — natija oldingi variant bilan bir xil, hujjat oʻzgarmaydi, −1 qaytadi */
  /** 05.12 (egasi): seksiya koʻchaga qaraganmi — tashqi devoridan 3–20 m da loyiha koʻchasi koridori yoki mavjud (OSM) yoʻl boʻlsa.
   *  Koʻcha ham, yoʻl ham maʼlum boʻlmasa — undefined (generator 1-qavatni oʻzgartirmaydi) */
  private streetTest(): ((s: { ring: XY[] }) => boolean) | undefined {
    const cors = this.plan().corridors, fr = frame(this.store.doc.origin);
    const roads = (this.ctxMgr.current?.osm.roads ?? []).map(r => ({ pts: r.pts.map(fr.toLocal), hw: Math.max(3, (r.w || 7) / 2) }));
    if (!cors.length && !roads.length) return undefined;
    const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
    const hit = (q: XY) => cors.some(c => pointIn(q, c)) || roads.some(r => r.pts.some((p, i) => i > 0 && segD(q, r.pts[i - 1], p) <= r.hw + 2));
    return s => {
      const R = s.ring, n = R.length; let A = 0; for (let i = 0; i < n; i++) { const p = R[i], q = R[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }
      const sg = A > 0 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const a = R[i], b = R[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 6) continue;
        const nx = sg * dy / L, ny = -sg * dx / L, m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        for (const d of [3, 6, 10, 15, 20]) if (hit([m[0] + nx * d, m[1] + ny * d])) return true;
      }
      return false;
    };
  }
  private generateBlock(i: number, quiet = false, over: Partial<GenParams> = {}, panelAll = false, skip?: (sig: string) => boolean): number {
    return this.genBatch(() => this.generateBlockRaw(i, quiet, over, panelAll, skip));
  }
  /**
   * 22.12: yer osti, stilobat va hovlidagi avtoturargohlar binolar yakuniy boʻlgach (qavatlar pasaytirilib, kvartira rejalari chiqqach) bir marta hisoblanadi —
   * izoh, chizma, talab va tushum bitta sondan (core/garagefit). Bir nechta daha birga qurilsa — hammasi oxirida.
   */
  private garTodo = new Map<string, { A: XY[]; levels: number; fit: boolean; most?: number; name: string }>();
  private genDepth = 0;
  /** genNotes qaysi dahaniki */
  private notesGrp = '';
  private genBatch<T>(f: () => T): T {
    this.genDepth++;
    try { return this.store.batch(() => { const r = f(); if (this.genDepth === 1) this.sizeGarages(); return r; }); } finally { if (--this.genDepth === 0) this.garTodo.clear(); }
  }
  private sizeGarages(): void {
    const doc = this.store.doc, todo = [...this.garTodo]; this.garTodo.clear();
    for (const [grp, q] of todo) {
      const g = doc.garages.find(x => x.grp === grp); if (!g) continue;
      let S: ReturnType<typeof sizeGarage> = null; try { S = sizeGarage(doc, g, q); } catch (e) { console.error(`sizeGarage ${grp}`, e); }
      const patch = S?.patch; this.run(() => this.store.dispatch(patch ? { type: 'updateGarage', id: g.id, patch } : { type: 'removeGarage', id: g.id }));
      const notes = S?.notes ?? ['Avtoturargoh uchun joy yetarli emas'];
      if (grp === this.notesGrp) this.genNotes = [...this.genNotes, ...notes];
      if (this.genAllNotes) { const N = this.genAllNotes, pre = `${q.name}: `; let k = N.length; while (k > 0 && !N[k - 1].startsWith(pre)) k--; N.splice(k || N.length, 0, ...notes.map(n => pre + n)); }
    }
  }
  private generateBlockRaw(i: number, quiet = false, over: Partial<GenParams> = {}, panelAll = false, skip?: (sig: string) => boolean): number {
    const plan = this.plan(), b = plan.blocks[i], lab = this.blockLabel(i); if (!b || !lab) return 0;
    const ud = useDef(b.use), name = this.unitName(i);
    // 05.11: «Avtoturargoh» — koʻp qavatli tanlangan boʻlsa, «Hammasi» ham qayta quradi
    if (b.use === 'avtoturargoh' && this.savedGen(i)?.mlType === 'kop') return this.generateParking(i, Number(this.savedGen(i)?.mlFloors) || 3, quiet);
    if (b.use === 'avtoturargoh' && this.savedGen(i)?.mlType === 'ochiq') return this.generateOpenLot(i, this.mlState(i), quiet);
    if (!ud.build) { if (!quiet) toast(`${name} — «${ud.name}», binolar joylashtirilmaydi`); return 0; }
    if (isSocial(b.use)) return this.generateSocial(i, quiet, skip);
    // 02.11: past qavatli tipologiya, chuqur kvartal — avval ichki koʻchalar, keyin har yangi kvartal alohida (faqat bitta kvartal tugmasida)
    if (!quiet && this.lowInner && !b.parcelId) { const t0 = ({ ...(i === this.selBlock || !this.savedGen(i) ? this.gen : { ...DEFAULT_GEN, ...(this.savedGen(i) as Partial<GenParams>) }), ...over }).typology; if (['yakka', 'juft', 'taunhaus', 'hovli'].includes(t0) && typoAllowed(b.use).includes(t0)) { const n = this.innerStreetsGen(i, t0 as LowKind, over); if (n >= 0) return n; } }
    // 12-band: tanlangan birlik — paneldagi parametrlar; qolganlari («Hammasi») — oʻzida saqlangan parametrlar (boʻlmasa panel)
    const sg = this.savedGen(i), base: GenParams = { ...(i === this.selBlock || panelAll || !sg || sg.soc ? this.gen : { ...DEFAULT_GEN, ...(sg as Partial<GenParams>) }), ...over };
    const okT = typoAllowed(b.use), base1: GenParams = okT.includes(base.typology) ? base : { ...base, typology: okT[0] };
    const g0: GenParams = usePreset(b.use, base1) ?? (ud.floors && !(LOW_T.includes(base1.typology) && base1.maxF <= 3) ? { ...base1, minF: ud.floors[0], maxF: ud.floors[1], nonRes: 0 } : base1);
    // seysmik boʻlma (QMQ 2.01.03-19, 3.1-jadval): seksiya uzunligi chegaradan oshmaydi
    const sysK = this.store.doc.settings.construct ?? 'monolit', lim = lenLimit(sysK, this.store.doc.settings.seismic, this.normSet()), pjL = projLimit(sysK, this.normSet()), g: GenParams = lim != null ? { ...g0, secLen: Math.min(g0.secLen, lim), maxLen: lim, ...(pjL != null ? { maxProj: pjL } : {}) } : g0;
    // 12.11 (G1): chegaradagi tor berk tirqishlar (ichki servis yoʻllari) generatsiya uchun yopiladi — core/slits
    const slit = genRing(b.rings[0]), R0 = slit.ring;
    const S = this.store.doc.settings, fr = frame(this.store.doc.origin), avoidG = this.genObstacles(b.parcelId ?? lab.id, b.rings[0]), streetT = this.streetTest();
    const run = (gx0: GenParams, edgeH?: (number | null)[]) => { const gx = this.siteCondGen(gx0), a = this.autoSb(i, gx, edgeH), ug = this.ugRing(i, gx); return { asb: a, r: generate(R0, { ...(a ? { ...gx, setback: a.dMin, ...(a.ring ? { setbackRing: a.ring } : {}) } : gx), ...(ug ? { ugRing: ug } : {}), ...(S.groundH ? { groundH: S.groundH } : {}), seismic: S.seismic, ...(S.recon ? { recon: true } : {}), lowFire: this.normSet() === 'UA' ? uaLowFire(this.store.doc) : lowFireNeed(this.store.doc), norms: this.genNorms() }, S.floorHeight, { garageLater: true, ...(this.genNorms() === 'UA' ? { lng: this.store.doc.origin[0], lat: this.store.doc.origin[1] } : {}), use: b.use, aptNet: S.aptNet, netToGross: S.netToGross, tashkent: isTashkent(S.district), avoid: avoidG, onStreet: streetT, ...(b.use === 'logistika' ? { logi: this.store.doc.zones.find(q => q.id === b.labelId)?.sub, rails: (this.store.doc.limits ?? []).filter(l => l.kind === 'temiryol' && l.rings?.[0]).map(l => l.rings![0].map(fr.toLocal)) } : {}) }) }; };
    let { asb, r } = run(g);
    // 05.11 (egasi): 2-oʻtish — chekinish har qirrada shu qirraga qaragan seksiyalarning haqiqiy balandligidan (79-band 1-izoh: loyihalashtirilgan
    // binoning balandligi); janub qirrasi pastroq → chekinish kichik → hovli kengroq. Yaqinlashguncha (farq ≤ 0,3 m) koʻpi bilan 3 oʻtish
    for (let it = 0; it < 3; it++) {
      const a0 = asb; if (!a0 || a0.andoza) break;
      const secs = r.sections.filter(x => x.kind !== 'arka').map(x => ({ ring: x.ring, H: bLevels(S, { floors: x.floors, nonRes: x.nonRes, z0: x.z0 }).top }));
      if (!secs.length) break;
      const eh = edgeHeights(R0, secs, a0.dMax + 1.5), a2 = this.autoSb(i, g, eh);   // chekinish chizigʻida turgan seksiyalar
      if (!a2 || Math.max(...a2.d.map((v, k) => Math.abs(v - a0.d[k]))) <= 0.3) { if (a2?.hs) asb = { ...a0, hs: a2.hs }; break; }
      const x = run(g, eh); if (!x.r.sections.some(q => q.kind !== 'stilobat')) break;
      ({ asb, r } = x);
    }
    // 04.11 (Murad Buildings sinovi, 2-band — D-14 uchburchak daha boʻsh qoldi): joy yetmasa, qavat oshirilmaydi (chekinish H × 0,25 va
    // oraliq 2·H ham oshadi) — qavat pasaytirilib (16 → 12 → 9 → 7 → 5 → 3), keyin minora bilan qayta urinish; natija boʻlmasa — aniq sabab
    const built = (x: typeof r) => x.sections.some(q => q.kind !== 'stilobat');
    if (!built(r) && !LOW_T.includes(g.typology) && g.typology !== 'ombor' && useDef(b.use).res > 0) {
      const tried: number[] = [];
      for (const f of [12, 9, 7, 5, 3].filter(f => f < g.maxF)) { tried.push(f); const x = run({ ...g, maxF: f, minF: Math.min(g.minF, f) }); if (built(x.r)) { ({ asb, r } = x); r.notes.unshift(tf(this.genNorms() === 'UA' ? 'Joy yetmadi (${a} qavatda) — qavat ${b} gacha pasaytirildi' : 'Joy yetmadi (${a} qavatda: chekinish H × 0,25 va oraliq 2·H) — qavat ${b} gacha pasaytirildi', { a: g.maxF, b: f })); break; } }
      if (!built(r) && g.typology !== 'minora') { const x = run({ ...g, typology: 'minora', maxF: Math.min(g.maxF, 9), minF: Math.min(g.minF, 5, g.maxF), towerF: Math.min(g.towerF ?? 16, 9, g.maxF) }); if (built(x.r)) { ({ asb, r } = x); r.notes.unshift(tr('Joy yetmadi — choʻziq seksiya oʻrniga minora (nuqtali bino), ≤ 9 qavat')); } }
      if (!built(r)) { const w = minWidth(R0), sb = this.autoSb(i, { ...g, maxF: 3, minF: Math.min(g.minF, 3) })?.dMin ?? g.setback; r.notes.unshift(tf('Bino sigʻmadi: dahaning eng tor joyi ≈ ${w} m; 3 qavatda ham chekinish ${s} m × 2 va seksiya chuqurligi ${d} m kerak', { w: Math.round(w), s: fmt(sb, 1), d: fmt(g.depth, 1) })); }
    }
    // 3b (02.11): taqiqlangan funksiya SMZ ichiga qoʻyilmaydi (SanQvaN 0103-25, 12-band; ShNQ 2.07.01-23, 146; qabriston — VM 101, 50-band) — uylar olinadi, seksiyalar qisqartiriladi
    { const dzOf = new Map<string, ReturnType<typeof denyZone>>(), dz = (u: string) => { if (!dzOf.has(u)) dzOf.set(u, denyZone(this.store.doc, u as Use)); return dzOf.get(u)!; };
      const byUse = new Map<string, typeof r.sections>(); for (const x of r.sections) { const u = x.use ?? b.use; byUse.set(u, [...(byUse.get(u) ?? []), x]); }
      const had = built(r);
      r.sections = [...byUse].flatMap(([u, xs]) => clipToSzz(xs, dz(u), r.notes));
      // 12.11 (G1): hammasi SMZ da qolgan boʻlsa — haqiqiy sabab: yaroqli maydon qancha va qayerda
      if (had && !built(r)) { const ua = usableOf(R0, dz(b.use)); r.notes.unshift(tf('Turar joy uchun yaroqli maydon ${u} ga — qolgan ${s} ga SMZ ichida (SanQvaN 0103-25, 12-band); yaroqli qismga chekinishlardan keyin seksiya sigʻmadi', { u: fmt(ua.usable / 1e4, 2), s: fmt(Math.max(0, ua.total - ua.usable) / 1e4, 2) })); } }
    if (skip?.(secSig(r.sections))) return -1;
    if (slit.n) r.notes.push(tf('Daha chegarasidagi ${n} ta tor tirqish (ichki servis yoʻli, eni < 10 m) generatsiya uchun yopildi — ${a} m² (TALQIN)', { n: slit.n, a: Math.round(slit.area) }));
    this.genNotes = asb ? [...[this.autoSbNote(asb)].filter(Boolean), ...r.notes] : r.notes; this.genFar = r.far ?? null; this.notesGrp = b.parcelId ?? lab.id;
    if (this.genAllNotes) this.genAllNotes.push(...this.genNotes.map(n => `${name}: ${n}`));   // 04.12 (sinov 25): «Hamma dahalarga» — har daha nomi bilan
    const use: Use = b.use;
    const grp = b.parcelId ?? lab.id, drop = staleGen(this.store.doc, grp, b.rings[0], r.sections.map(x => x.ring));
    if (drop.bids.length) this.genNotes = [...this.genNotes, tf('${n} ta eski avtomatik bino (oldingi generatsiyadan) almashtirildi — ustma-ust tushmasligi uchun', { n: drop.bids.length })];
    this.run(() => this.store.dispatch({ type: 'replaceGroup', grp, drop, label: b.parcelId ? undefined : { ...lab, gen: { ...base } }, ...(b.parcelId ? { parcelGen: { ...base } } : {}),
      sections: r.sections.map(x => ({ footprint: x.ring.map(fr.toGeo), floors: x.floors, nonRes: (use === 'turar' && x.kind === 'qator') ? 0 : x.nonRes, use: (x.use as Use) ?? use, kind: x.kind, z0: x.z0, blind: x.blind, ...(x.plot ? { plot: x.plot.map(fr.toGeo) } : {}), ...(x.joint ? { joint: true } : {}), ...(x.docks ? { docks: x.docks } : {}), ...(x.hall ? { hall: x.hall } : {}), ...(x.ground ? { ground: x.ground } : {}) })),
      garage: r.parking ? { kind: r.parking.kind, ring: r.parking.ring.map(fr.toGeo), levels: r.parking.levels, spaces: r.parking.spaces, ...(r.parking.need != null ? { need: r.parking.need } : {}), ...(r.parking.module ? { module: r.parking.module } : {}), ...(r.parking.stalls ? { stalls: r.parking.stalls.map(q => q.map(fr.toGeo)) } : {}), ...(r.parking.aisles ? { aisles: r.parking.aisles.map(q => q.map(fr.toGeo)) } : {}), ...(r.parking.ramps ? { ramps: r.parking.ramps.map(q => q.map(fr.toGeo)) } : {}), ...(r.parking.cores ? { cores: r.parking.cores.map(q => q.map(fr.toGeo)) } : {}), ...(r.parking.cols ? { cols: r.parking.cols.map(q => q.map(fr.toGeo)) } : {}), ...(r.parking.truck ? { truck: true as const } : {}), ...(r.parking.spur ? { spur: r.parking.spur.map(fr.toGeo) } : {}) } : null }));
    if (r.parking && !r.parking.truck) this.garTodo.set(grp, { A: r.parking.ring, levels: r.parking.levels, fit: (base.parkNorm ?? true) && this.genNorms() !== 'intl', name, ...(r.typology === 'savdo_blok' ? { most: Infinity } : {}) });
    if (!quiet) { const fx = this.repairNorms(new Set([grp])); if (fx.length) this.genNotes = [...this.genNotes, ...fx]; }
    if (!quiet) toast(r.sections.length ? `${name}: ${r.sections.length} seksiya` : (r.notes[0] ?? 'Seksiya joylashmadi'));
    return r.sections.length;
  }

  /**
   * 04.11 (Murad Buildings sinovi, 1-band): generatsiyadan keyin meʼyoriy qoidalar (spacing-79, fire-56, redline-79, street-overlap,
   * seismic-height) ishga tushiriladi; avtomatik binolar qavati pasaytiriladi yoki seksiya olinadi (core/normfix). grps — faqat shu guruhlar.
   */
  private repairNorms(grps?: Set<string>): string[] {
    const before = this.store.doc, r = repairGen(before, { grps, norms: this.genNorms() });
    if (r.lowered || r.removed || r.joints) {
      const after = new Map(r.doc.buildings.map(b => [b.id, b]));
      this.run(() => this.store.batch(() => { for (const b of before.buildings) { const a = after.get(b.id); if (!a) this.store.dispatch({ type: 'removeBuilding', id: b.id }); else if (a.floors !== b.floors || !!a.joint !== !!b.joint) this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { floors: a.floors, ...(a.joint ? { joint: true } : {}), gen: b.gen } }); } }));
    }
    return r.notes;
  }

  /**
   * Ichki koʻchalar (02.11): kvartal chuqur boʻlsa — oʻtish yoʻllari (otish-8) qoʻshiladi, kvartal boʻlinadi; yangi kvartallarga shu
   * funksiya belgisi va generator parametrlari beriladi, har biri generatsiya qilinadi. Koʻcha kerak boʻlmasa −1 (oddiy generatsiya).
   */
  private innerStreetsGen(i: number, t: LowKind, over: Partial<GenParams>): number {
    const doc = this.store.doc, fr = frame(doc.origin), b = this.plan().blocks[i], lab = this.blockLabel(i); if (!b || !lab) return -1;
    const axes = [...doc.streets.map(st => st.axis.map(fr.toLocal)), ...this.ctxRoads().map(rd => rd.pts.map(q => fr.toLocal(q)))];
    const lines = innerStreets(b.rings[0], withPN(this.normSet(), () => lowP(t)).plotD, profileWidth(profileById('otish-8')), axes); if (!lines.length) return -1;
    const old = b.rings[0], use = b.use, gen = { ...this.gen, ...over };
    this.run(() => { for (const l of lines) this.store.dispatch({ type: 'addStreet', axis: l.map(fr.toGeo), profile: 'otish-8' }); });
    // yangi kvartallar: eski kvartal ichidagilar; belgisiz qolganlariga shu funksiya
    const subs = () => this.plan().blocks.map((x, k) => ({ x, k })).filter(({ x }) => pointIn(x.centroid, [old]));
    const add = subs().filter(({ x }) => !x.labelId).map(({ x }) => ({ id: uid('z_'), at: fr.toGeo(x.centroid), use, gen: { ...gen } }));
    if (add.length) this.run(() => this.store.dispatch({ type: 'setZones', zones: [...this.store.doc.zones, ...add] }));
    let n = 0; for (const { k } of subs()) { this.selBlock = k; n += this.generateBlock(k, true, { ...over, typology: t }); }
    toast(tf('${s} ta ichki koʻcha (oʻtish yoʻli 8 m) va ${n} ta uy', { s: lines.length, n }));
    this.renderPanel(); this.renderKpi();
    return n;
  }

  /** avto chekinish (core/setback): koʻchaga qaragan fasad balandligi va tutash eng tor loyiha koʻchasi boʻyicha; past qavatlilarda — null (oʻz qoidasi) */
  /** bino boʻyicha k-sath balandligi (core/levels: baland 1-qavat) */
  private lz(bid: string, k: number): number { const doc = this.store.doc, b = doc.buildings.find(x => x.id === bid); return b ? levelZ(doc.settings, b, k) : k * doc.settings.floorHeight; }
  /**
   * Avto chekinish (01.11): ShNQ 2.07.01-23, 79-band, 2-jadval — har kvartal qirrasi boʻyicha: loyiha koʻchasi (qizil chiziq) — H × 0,25,
   * uchastka cheti — «koʻcha» (H × 0,25) yoki «qoʻshni» (derazali uzun tarz H × kʏ / 2). Ixtiyoriy andoza H/W (hw > 0) — koʻcha qirralarida qoʻshiladi.
   * H — yer sathidan eng yuqori qavat tepasigacha (core/levels: baland 1-qavat bilan). Past qavatlilarda — null (oʻz qoidasi).
   */
  /** 05.11: kvartal qirralari turi (koʻcha / qoʻshni) va loyiha koʻchalari — chekinish va yer osti avtoturargoh chegarasi uchun */
  private edgeInfo(i: number, g: GenParams): { ring: XY[]; kinds: EdgeKind[]; streets: { axis: XY[]; w: number; main: boolean }[] } | null {
    const b = this.plan().blocks[i]; if (!b) return null;
    const doc = this.store.doc, fr = frame(doc.origin), ring = genRing(b.rings[0]).ring;   // 12.11 (G1): tirqishlar yopilgan
    const streets = doc.streets.map(s => ({ axis: s.axis.map(fr.toLocal), w: profileWidth(profileById(s.profile)), main: /magistral/.test(profileById(s.profile).cat ?? '') }));
    return { ring, streets, kinds: edgeKinds(ring, streets, g.siteEdges ?? doc.siteEdges ?? 'kocha') };
  }
  /** 05.11 (egasi): yer osti avtoturargoh chegarasi — kvartal chegarasidan, koʻcha qirralarida ugStreet, qoʻshni qirralarida ugSide (ANDOZA) */
  private ugRing(i: number, g: GenParams): XY[] | null {
    if ((g.parking ?? 'yoq') !== 'yer_osti') return null;
    const e = this.edgeInfo(i, g); if (!e) return null;
    return insetVar(e.ring, e.kinds.map(k => (k === 'kocha' ? g.ugStreet ?? UG_STREET : g.ugSide ?? UG_SIDE)));
  }
  private autoSb(i: number, g: GenParams, edgeH?: (number | null)[]): { ring: XY[] | null; d: number[]; kinds: EdgeKind[]; H: number; dMin: number; dMax: number; hw?: AutoSetback; andoza?: boolean; /** 11.11: xalqaro toʻplam (norms/sets) */ intl?: boolean; /** 19.12.2026: DBN */ ua?: boolean; /** 05.11: har qirra balandligi (2-oʻtish) */ hs?: number[]; /** 23.12: qoʻshni bino sababli oshgan qirralar */ nb?: boolean[]; /** chekinish qoʻlda berilgan, faqat nb qirralari oshgan */ qol?: true } | null {
    if (LOW_T.includes(g.typology) || (!g.setbackAuto && !(this.genNorms() === 'UZ' && this.store.doc.nbrs?.length))) return null;
    const b = this.plan().blocks[i], e = this.edgeInfo(i, g); if (!b || !e) return null;
    const doc = this.store.doc, { ring, streets, kinds } = e;
    const F = g.typology === 'minora' ? (g.towerF ?? g.maxF) : g.maxF, H = bLevels(doc.settings, { floors: F, nonRes: g.nonRes ?? 0 }).top;
    // 05.11 (egasi): 2-oʻtish — har qirrada shu qirraga qaragan seksiyalarning haqiqiy balandligi (core/setback.edgeHeights); qaragan seksiya yoʻq — umumiy H
    const Hk = (k: number) => edgeH?.[k] ?? H;
    // 23.12 (egasi: «yonidagi qoʻshni obyektga ham yaqin qilib qurib qoʻyyapti»): chegara ortidagi mavjud binogacha 2-jadval masofasi (core/nbrgap)
    const nb = this.genNorms() === 'UZ' && doc.nbrs?.length && sb79Applies(b.use, F) ? nbrSetbacks(ring, doc.nbrs.map(n => ({ ring: n.ring.map(frame(doc.origin).toLocal), h: n.h, t: n.t })), Hk, { half: doc.settings.recon || g.insol !== false, seis8: (doc.settings.seismic ?? 0) >= 8, nuqta: g.typology === 'minora' }) : null;
    // chekinish qoʻlda berilgan boʻlsa ham: qoʻshni bino roʻparasidagi qirralar meʼyorgacha suriladi, qolganlari — qoʻldagi qiymat
    if (!g.setbackAuto) {
      if (!nb || (!edgeH && !nb.some(v => v > g.setback))) return null;
      const d = nb.map(v => Math.max(v, g.setback));
      return { ring: insetVar(ring, d), d, kinds, H, dMin: Math.min(...d), dMax: Math.max(...d), qol: true, nb: nb.map(v => v > g.setback), ...(edgeH ? { hs: ring.map((_, k) => Hk(k)) } : {}) };
    }
    // 05.11 (egasi: «nega chekinish barcha turdagi binolar uchun bir xil?»): 79-band — «Уч ва ундан юқори кўп қаватли турар жой бинолари ва
    // барча ётоқ ўринлари мавжуд бўлган бинолар орасидаги масофалар» — 2-jadval faqat 3+ qavatli turar joy va yotoq oʻrinli binolarga.
    // Ofis, savdo, maʼmuriy va boshqa noturar — 2-jadval chekinishi yoʻq: qoʻlda berilgan chekinish (ANDOZA)
    // 12.11 (meʼyorlar toʻplami, 3-bosqich): «Uchastka shartlari» — koʻcha / yon / orqa chekinishlari kiritilgan boʻlsa, generator ham shunga amal qiladi
    const sc = doc.settings.siteCond, anyK = kinds.includes('kocha');
    const scEdge = (k: number): number | undefined => {
      if (!sc) return undefined;
      if (kinds[k] === 'kocha') return sc.sbStreet;
      const n = kinds.length, adj = kinds[(k + n - 1) % n] === 'kocha' || kinds[(k + 1) % n] === 'kocha';
      return !anyK || adj ? sc.sbSide : sc.sbRear;
    };
    if (!sb79Applies(b.use, F)) { const d = ring.map((_, k) => Math.max(g.setback, scEdge(k) ?? 0)); return { ring: insetVar(ring, d), d, kinds, H, dMin: Math.min(...d), dMax: Math.max(...d), andoza: true }; }
    const hwOn = (g.hw ?? SB_HW) > 0, hw = hwOn ? autoSetback(H, blockStreetWidth(ring, streets), (g.nonRes ?? 0) > 0, g.hw) : undefined;
    // 11.11: xalqaro toʻplam — koʻcha tomoni qoʻlda berilgan chekinish (mahalliy zonalash sharti), qoʻshni tomoni ADG 3F-1
    const set = this.genNorms(), intl = set === 'intl', ua = set === 'UA';
    const d = ring.map((p, k) => { const q = ring[(k + 1) % ring.length], s0 = scEdge(k);
      // xalqaro toʻplamda kiritilgan shart andoza (ADG) oʻrniga; Oʻzbekistonda ShNQ talabi bilan kattasi
      const n = intl && s0 !== undefined ? 0 : boundaryNeed(kinds[k], Hk(k), true, azOf([q[0] - p[0], q[1] - p[1]]), set, ua ? edgeMain(p, q, streets) ?? true : undefined);
      return Math.round(Math.max(n, nb?.[k] ?? 0, s0 ?? 0, intl && kinds[k] === 'kocha' && s0 === undefined ? g.setback : 0, kinds[k] === 'kocha' && hw ? hw.d : 0) * 10) / 10; });
    return { ring: insetVar(ring, d), d, kinds, H, dMin: Math.min(...d), dMax: Math.max(...d), hw, ...(edgeH ? { hs: ring.map((_, k) => Hk(k)) } : {}), ...(nb?.some((v, k) => v > 0 && d[k] <= v + 0.05) ? { nb: nb.map((v, k) => v > 0 && d[k] <= v + 0.05) } : {}), ...(intl ? { intl: true } : {}), ...(ua ? { ua: true } : {}) };
  }
  /** 12.11 (uchastka shartlari): balandlik chegarasi — qavatlar soni kamayadi; binolar orasi — generator qator oraligʻi */
  private siteCondGen(g: GenParams): GenParams {
    const sc = this.store.doc.settings.siteCond; if (!sc) return g;
    const r: GenParams = { ...g, ...(sc.gap !== undefined ? { gapMin: sc.gap } : {}) };
    if (sc.hMax !== undefined) {
      const fit = (F: number) => { let f = F; while (f > 1 && bLevels(this.store.doc.settings, { floors: f, nonRes: g.nonRes ?? 0 }).top > sc.hMax! + 0.05) f--; return f; };
      r.maxF = fit(g.maxF); r.minF = Math.min(g.minF, r.maxF); if (g.towerF !== undefined) r.towerF = fit(g.towerF);
    }
    return r;
  }
  private autoSbNote(a: NonNullable<ReturnType<Editor['autoSb']>>): string {
    const ks0 = a.kinds.map((k, i) => ({ k, d: a.d[i], nb: !!a.nb?.[i] })), ks = ks0.filter(x => !x.nb), ns = ks0.filter(x => x.nb), kc = ks.filter(x => x.k === 'kocha'), qs = ks.filter(x => x.k === 'qoshni');
    const rng = (xs: { d: number }[]) => { const lo = Math.min(...xs.map(x => x.d)), hi = Math.max(...xs.map(x => x.d)); return lo === hi ? fmt(lo, lo % 1 ? 1 : 0) : `${fmt(lo, lo % 1 ? 1 : 0)}–${fmt(hi, hi % 1 ? 1 : 0)}`; };
    if (a.andoza && this.genNorms() === 'UA') return tf('Chekinish ${d} m — ANDOZA; DBN 6.1.17 koʻp kvartirali uylarga tegishli', { d: fmt(a.dMin, a.dMin % 1 ? 1 : 0) });
    if (a.ua) return [tf('Chekinish (ДБН Б.2.2-12:2019): H = ${h} m', { h: fmt(a.H, 1) }),
      ...(kc.length ? [tf('koʻcha tomoni ${d} m (6.1.17: magistral 6, turar joy koʻchasi 3; toifasi nomaʼlum — 6)', { d: rng(kc) })] : []),
      ...(qs.length ? [tf('qoʻshni tomoni ${d} m (maishiy masofaning yarmi, ANDOZA; qoʻshnida hovli uylari saqlansa — 10 / 15 / 20 m, 6.1.16.1)', { d: rng(qs) })] : [])].join(' · ');
    if (a.andoza) return tf('Chekinish ${d} m — ANDOZA; 2-jadval qoʻllanmaydi (79-band: 3+ qavatli turar joy va yotoq oʻrinli binolar)', { d: fmt(a.dMin, a.dMin % 1 ? 1 : 0) });
    if (a.intl) return [tf('Chekinish (xalqaro andoza): H = ${h} m', { h: fmt(a.H, 1) }),
      ...(kc.length ? [tf('koʻcha tomoni ${d} m (qoʻlda — mahalliy zonalash sharti)', { d: rng(kc) })] : []),
      ...(qs.length ? [tf('qoʻshni tomoni ${d} m (ADG 3F-1: binolar orasining yarmi)', { d: rng(qs) })] : [])].join(' · ');
    if (a.qol) return ns.length ? tf('mavjud qoʻshni bino tomoni ${d} m (binolar orasi, 2-jadval)', { d: rng(ns) }) : '';
    const hsR = a.hs ? (() => { const lo = Math.min(...a.hs), hi = Math.max(...a.hs); return lo === hi ? fmt(lo, 1) : `${fmt(lo, 1)}–${fmt(hi, 1)}`; })() : null;
    return [hsR && hsR !== fmt(a.H, 1) ? tf('Chekinish (79-band, 2-jadval): H qirralar boʻyicha ${h} m (shu qirradagi seksiyalar)', { h: hsR }) : tf('Chekinish (79-band, 2-jadval): H = ${h} m', { h: fmt(a.H, 1) }),
      ...(kc.length ? [tf('koʻcha tomoni ${d} m (H × 0,25)', { d: rng(kc) })] : []),
      ...(qs.length ? [tf('qoʻshni tomoni ${d} m (H × kʏ / 2)', { d: rng(qs) })] : []),
      ...(ns.length ? [tf('mavjud qoʻshni bino tomoni ${d} m (binolar orasi, 2-jadval)', { d: rng(ns) })] : []),
      ...(a.hw ? [tf('andoza H/W ≤ ${k} — ${d} m', { k: fmt(a.hw.k, 1), d: fmt(a.hw.d, 1) })] : [])].join(' · ');
  }

  /* ---------- ijtimoiy binolar (maktab, MTM, poliklinika) ---------- */
  private socMod: Record<SocialUse, Module> = { maktab: 'taroq', mtm: 'chiziq', poliklinika: 'blok' };
  private socM2: Record<SocialUse, number> = { maktab: SOCIAL.maktab.m2, mtm: SOCIAL.mtm.m2, poliklinika: SOCIAL.poliklinika.m2 };
  /** Ukraina: DBN da bino m²/oʻrin yoʻq — foydalanuvchi kiritmaguncha andoza ishlatilmaydi */
  private socM2u: Partial<Record<SocialUse, boolean>> = {};
  private socNoM2(u: SocialUse): boolean { return this.normSet() === 'UA' && !this.socM2u[u]; }
  private socFloors: Record<SocialUse, number> = { maktab: SOCIAL.maktab.floors, mtm: SOCIAL.mtm.floors, poliklinika: SOCIAL.poliklinika.floors };
  private socCap: Record<string, number> = {};
  /** 12-band: korpus eni (null — modul odatiysi) va eng katta uzunligi (0 — cheklanmagan), m */
  private socBW: Record<SocialUse, number | null> = { maktab: null, mtm: null, poliklinika: null };
  private socBL: Record<SocialUse, number> = { maktab: 0, mtm: 0, poliklinika: 0 };
  /** daha yoki yer uchastkasida saqlangan generator parametrlari */
  /**
   * Koʻcha siljitilganda / profili oʻzgarganda (egasi, 30.10): chegarasi oʻzgargan kvartal va yer uchastkalarida avtomatik binolar
   * saqlangan generator parametrlari bilan qayta generatsiya qilinadi (binolar yoʻlga moslanadi). Qoʻlda chizilgan binolar tegilmaydi
   * (replaceGroup faqat eski avtomatik binolarni almashtiradi). Sudrash paytida 400 ms kechikish bilan — oxirgi holat boʻyicha.
   */
  /** 10.12 (egasi: «ushlab tortsa generatsiya qila oladimi»): ochiq avtoturargoh parseli chegarasi surilsa — joylar qayta joylashadi */
  private lotTimer: ReturnType<typeof setTimeout> | null = null;
  private regenLot(parcelId: string): void {
    if (this.lotTimer) clearTimeout(this.lotTimer);
    this.lotTimer = setTimeout(() => { this.lotTimer = null; const i = this.plan().blocks.findIndex(b => b.parcelId === parcelId);
      if (i >= 0 && this.savedGen(i)?.mlType === 'ochiq' && this.store.doc.garages.some(g => g.grp === parcelId)) { this.store.batch(() => this.generateOpenLot(i, this.mlState(i), true)); this.renderPanel(); this.renderKpi(); } }, 400);
  }
  private regenTimer: ReturnType<typeof setTimeout> | null = null;
  private regenPrev: PlanGeo | null = null;
  /** kutsin: oʻzgarish koʻcha lentasidan — savol tahrir tugaguncha kutadi (lenta yopilganda bir marta soʻraladi) */
  private regenAfterStreets(prev: PlanGeo, ms = 400, kutsin = false): void {
    if (!this.regenPrev) this.regenPrev = prev;
    if (this.regenTimer) clearTimeout(this.regenTimer);
    this.regenTimer = setTimeout(() => {
      this.regenTimer = null; const old = this.regenPrev; this.regenPrev = null; if (!old) return;
      const doc = this.store.doc, cur = this.plan(), keyOf = (r: XY[]) => r.map(p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(';');
      const oldKey = new Map<string, string>(); old.blocks.forEach(b => oldKey.set(b.parcelId ?? b.labelId ?? '', keyOf(b.rings[0])));
      const todo: number[] = [], editedN: number[] = [];
      cur.blocks.forEach((b, i) => {
        const grp = b.parcelId ?? b.labelId; if (!grp) return;
        const lot = this.savedGen(i)?.mlType === 'ochiq' && doc.garages.some(g => g.grp === grp);   // 10.12: ochiq avtoturargoh ham (binosiz)
        const auto = doc.buildings.filter(x => x.gen?.grp === grp); if ((!auto.length && !lot) || !this.savedGen(i)) return;
        const was = oldKey.get(grp); if (was == null || was === keyOf(b.rings[0])) return;   // chegara oʻzgarmagan
        todo.push(i); const ne = auto.filter(x => x.gen?.edited).length; if (ne) editedN.push(ne);
      });
      if (!todo.length) return;
      const go = () => { let n = 0; this.genBatch(() => { for (const i of todo) if (this.generateBlock(i, true) > 0) n++; }); if (n) { toast(tf('${n} ta kvartal yoʻlga moslab qayta generatsiya qilindi', { n })); this.renderPanel(); this.renderKpi(); } this.warnOverlap(); };
      // qoʻlda tahrirlangan avtomatik binolar bor — avval soʻraladi (egasi, 30.10): tahrir yoʻqoladi
      if (editedN.length && kutsin && this.lenta) { this.regenPrev = old; return; }
      if (editedN.length) this.askRegen(editedN.reduce((t, v) => t + v, 0), go, () => this.warnOverlap()); else go();
    }, ms);
  }

  /** Qayta generatsiya tasdigʻi (qoʻlda tahrirlangan avtomatik binolar yangisiga almashadi) */
  /** Koʻcha koridoriga tushgan binolar haqida ogohlantirish (hisob tugagach) */
  private warnOverlap(): void {
    setTimeout(() => { const n = this.last?.d.streetOverlap.length ?? 0; if (n) toast(tf('${n} ta bino koʻcha koridoriga tushdi — reyestrda qizil; bino panelida «Koʻchadan chiqarish»', { n })); }, 900);
  }
  private askRegen(nEdited: number, go: () => void, keep?: () => void): void {
    injectChzCss(); document.getElementById('regenAsk')?.remove();
    const back = h('div', { class: 'chzs-back', id: 'regenAsk' });
    const close = () => back.remove();
    back.append(h('div', { class: 'chzs', role: 'dialog', 'aria-modal': 'true' },
      h('h2', {}, tr('Koʻcha oʻzgardi — binolar qayta generatsiya qilinsinmi?')),
      h('p', {}, tf('${n} ta avtomatik bino qoʻlda tahrirlangan (qavatlar, fasad yoki reja). Qayta generatsiyada bu tahrirlar yoʻqoladi; binolar yangi kvartal chegarasiga moslanadi.', { n: nEdited })),
      h('button', { type: 'button', class: 'chzs-o rec', id: 'regenYes', onclick: () => { close(); go(); } }, h('b', {}, tr('Qayta generatsiya qilish')), h('span', {}, tr('tahrirlar yoʻqoladi, binolar yoʻlga moslanadi'))),
      h('button', { type: 'button', class: 'chzs-o', id: 'regenNo', onclick: () => { close(); keep?.(); } }, h('b', {}, tr('Binolarni qoldirish')), h('span', {}, tr('binolar joyida qoladi — koʻcha ustiga tushgan boʻlsa qoʻlda tuzating')))));
    document.body.append(back);
  }

  private savedGen(i: number): Record<string, unknown> | null {
    const b = this.plan().blocks[i]; if (!b) return null;
    const doc = this.store.doc;
    const g = b.parcelId ? doc.parcels.find(p => p.id === b.parcelId)?.gen : doc.zones.find(z => z.id === b.labelId)?.gen;
    return g && typeof g === 'object' ? g : null;
  }
  /** tanlov oʻzgarganda — shu birlikning saqlangan parametrlari panelga yuklanadi */
  private genFor = '';
  private loadGenFor(i: number | null): void {
    const b = i != null ? this.plan().blocks[i] : null, key = b ? `${b.parcelId ?? b.labelId ?? i}|${b.use}` : '';
    if (key === this.genFor) return; this.genFor = key;
    const sg = i != null ? this.savedGen(i) : null; if (!sg || !b) return;
    const soc = sg.soc as { mod?: Module; m2?: number; m2u?: boolean; floors?: number; bw?: number | null; bl?: number; cap?: number } | undefined;
    if (soc && isSocial(b.use)) {
      const u = b.use as SocialUse;
      if (soc.mod && SOCIAL[u].modules.some(m => m.id === soc.mod)) this.socMod[u] = soc.mod;
      if (typeof soc.m2 === 'number') this.socM2[u] = soc.m2; this.socM2u[u] = soc.m2u === true;
      if (typeof soc.floors === 'number') this.socFloors[u] = soc.floors;
      this.socBW[u] = typeof soc.bw === 'number' ? soc.bw : null; this.socBL[u] = typeof soc.bl === 'number' ? soc.bl : 0;
      if (typeof soc.cap === 'number') this.socCap[key] = soc.cap;
    } else if (!soc) this.gen = { ...DEFAULT_GEN, ...(sg as Partial<GenParams>) };
  }
  /** sigʻim: ehtiyoj (loyiha aholisi × stat.uz yosh tarkibi) va parsel maydoni (41-jadval / 543-band) dan kichigi */
  private socTarget(i: number): { use: SocialUse; demand: number; plot: number; cap: number } | null {
    const b = this.plan().blocks[i]; if (!b || !isSocial(b.use)) return null;
    const pop = this.last?.d.population ?? 0, demand = this.normSet() === 'UA' ? 0 : Math.round(socialDemand(b.use, pop, demoRow(this.distLive()))), plot = plotCapacity(b.use, b.area, this.normSet() === 'UA');
    const key = `${b.parcelId ?? b.labelId ?? String(i)}|${b.use}`, typical = { maktab: 1000, mtm: 240, poliklinika: 500 }[b.use], auto = demand > 0 ? Math.min(demand, plot) : Math.min(plot, typical);
    return { use: b.use, demand, plot, cap: this.socCap[key] ?? Math.max(b.use === 'poliklinika' ? 50 : 40, auto) };
  }
  private generateSocial(i: number, quiet = false, skip?: (sig: string) => boolean): number {
    const plan = this.plan(), b = plan.blocks[i], lab = this.blockLabel(i), t = this.socTarget(i); if (!b || !lab || !t) return 0;
    if (this.socNoM2(t.use)) { this.genNotes = [tr('DBN da bino maydoni (m² / oʻrin) berilmagan — «m² / oʻrin» qatoriga oʻz qiymatingizni kiriting.')]; if (!quiet) { toast(this.genNotes[0]); this.renderPanel(); } return 0; }
    // 18.11: «Boshqa variant» — tanlangan birlikda panel varianti, qolganlarida («Hammasi») saqlangani (core/social: socialVary)
    const sv = this.savedGen(i) as { soc?: { v?: number } } | null, vr = i === this.selBlock ? (this.gen.variant ?? 0) : (sv?.soc?.v ?? 0);
    const doc = this.store.doc, fr = frame(doc.origin), ring = b.rings[0], n = ring.length;
    // 39-jadval: qizil chiziqqa (loyiha koʻchasi koridori yoki uchastka chegarasi) yaqin qirralardan 25 m, qolganidan 6 m
    const lines = [...plan.corridors.flatMap(mp => mp), ...(doc.site?.rings.map(r => r.map(fr.toLocal)) ?? [])];
    const near = (p: XY) => lines.some(r => { for (let k = 0; k < r.length; k++) { const a = r[k], q = r[(k + 1) % r.length], dx = q[0] - a[0], dy = q[1] - a[1], L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); if (Math.hypot(a[0] + dx * u - p[0], a[1] + dy * u - p[1]) < 1.5) return true; } return false; });
    const red = t.use !== 'poliklinika' ? 25 : 6;
    const sb = ring.map((p, k) => near([(p[0] + ring[(k + 1) % n][0]) / 2, (p[1] + ring[(k + 1) % n][1]) / 2]) ? red : 6);
    // 06.11 (c62): QMQ 2.01.03-19, 3.1-jadval 2-izoh — 8–9 ballda bogʻcha 2 qavat, maktab 3; > 9 ballda ikkalasi 2 qavat
    const fLim = socialFloorLimit(t.use, this.store.doc.settings.seismic, this.normSet()) ?? SOCIAL[t.use].maxFloors, fl0 = Math.min(this.socFloors[t.use], fLim), fNotes: string[] = [];
    if (fl0 < this.socFloors[t.use]) fNotes.push(this.normSet() === 'UA' ? tf('Qavatlar ${a} → ${b}: ${d}.', { a: this.socFloors[t.use], b: fl0, d: t.use === 'maktab' ? 'ДБН В.2.2-3:2018, п. 6.9' : 'ДБН В.2.2-4, п. 7.1.4' }) : tf('Qavatlar ${a} → ${b}: QMQ 2.01.03-19, 3.1-jadval 2-izoh (${s} ball).', { a: this.socFloors[t.use], b: fl0, s: this.store.doc.settings.seismic }));
    const run = (f: number) => socialPlan(ring, t.use, t.cap, this.socMod[t.use], this.socM2[t.use], f, sb, this.socBW[t.use] ?? undefined, this.socBL[t.use] || undefined, vr);
    let sp = run(fl0), fl = fl0;
    // MTM: sigʻmasa — qavat meʼyor chegarasigacha oshiriladi (avval 1–2 qavat; ANDOZA tartibi)
    // 11.11 (c75): maktab ham — sigʻmasa qavat meʼyor chegarasigacha (QMQ 2.01.03-19: 8–9 ballda 3; past seysmiklikda — 4, ANDOZA)
    if ((t.use === 'mtm' || t.use === 'maktab') && (sp.scale ?? 1) < 0.99 && fl0 < fLim) { const sp2 = run(fLim); if (sp2.sections.length && (sp2.scale ?? 1) > (sp.scale ?? 1)) { sp = sp2; fl = fLim; fNotes.push(tf('Bino sigʻmadi — ${n} qavat olindi (meʼyor chegarasi).', { n: fLim })); } }
    const capAct = t.use !== 'poliklinika' ? Math.min(t.cap, Math.floor(sp.gfa / this.socM2[t.use] + 1e-6)) : t.cap;   // MTM, maktab: bino sigʻimi (5-ilova: 33 / 24 m²/oʻrin)
    if (t.use !== 'poliklinika' && sp.sections.length && capAct < t.cap * 0.95 && (sp.scale ?? 1) >= 0.99) fNotes.push(tf('Bino toʻliq sigʻmadi: ${a} / ${b} oʻrin — chekinishlar ichida joy kam (qizil chiziqdan 25 m, 39-jadval). Parselni kattalashtiring yoki modulni oʻzgartiring.', { a: capAct, b: t.cap }));
    if (sp.sections.length && skip?.(secSig(sp.sections))) return -1;
    const soc = { soc: { mod: this.socMod[t.use], m2: this.socM2[t.use], ...(this.normSet() === 'UA' ? { m2u: true } : {}), floors: this.socFloors[t.use], bw: this.socBW[t.use], bl: this.socBL[t.use], cap: t.cap, ...(vr ? { v: vr } : {}) } };
    const grp = t.use === 'mtm' ? [tf('Guruhlar: ${g} (${n} boladan — ANDOZA); guruh maydonchalari ${g} × ${p} m² soyabon bilan, sport maydoni, xoʻjalik zonasi — uchastkada.', { g: mtmGroups(capAct), n: MTM.group, p: MTM.play })] : [];
    this.genNotes = [tf('${n}: ${c} ${u} · ${g} m² GFA · ${f} qavat (${m} m²/${u})', { n: tr(SOCIAL[t.use].name), c: fmt(capAct), u: tr(SOCIAL[t.use].unit), g: fmt(sp.gfa), f: fl, m: this.socM2[t.use] }), ...fNotes, ...grp, ...sp.notes]; this.genFar = null;
    if (!sp.sections.length) { if (!quiet) toast(sp.notes[0] ?? 'Joylashmadi'); return 0; }
    const sgrp = b.parcelId ?? lab.id, drop = staleGen(this.store.doc, sgrp, b.rings[0], sp.sections.map(x => x.ring));
    this.run(() => this.store.dispatch({ type: 'replaceGroup', grp: sgrp, drop, label: b.parcelId ? undefined : { ...lab, gen: soc }, ...(b.parcelId ? { parcelGen: soc } : {}),
      sections: sp.sections.map(x => ({ footprint: x.ring.map(fr.toGeo), floors: x.floors, nonRes: 0, use: t.use, kind: 'ijtimoiy' })), garage: null }));
    if (!quiet) toast(`${this.unitName(i)}: ${tr(SOCIAL[t.use].name).toLowerCase()} — ${fmt(capAct)} ${tr(SOCIAL[t.use].unit)}, ${fmt(sp.gfa)} m²`);
    return sp.sections.length;
  }
  /** 05.11: «Avtoturargoh» birligi — tur tanlovi (ochiq / koʻp qavatli), qavatlar; tanlov joylashtirilguncha shu yerda */
  private mlPick = new Map<string, MlSt>();
  private mlGrp(i: number): string | null { const b = this.plan().blocks[i]; return b ? b.parcelId ?? this.blockLabel(i)?.id ?? null : null; }
  private mlState(i: number): MlSt {
    const grp = this.mlGrp(i), sg = this.savedGen(i), gar = this.store.doc.garages.find(g => g.grp === grp && g.kind === 'kop_qavatli'), og = this.store.doc.garages.find(g => g.grp === grp && g.kind === 'yer_usti');
    const mod = (['p90', 'p60', 'p45'] as const).find(m => m === (sg?.lotMod ?? og?.module)) ?? 'p90';
    return (grp ? this.mlPick.get(grp) : undefined) ?? { t: gar || sg?.mlType === 'kop' ? 'kop' : 'ochiq', f: gar?.levels ?? (Number(sg?.mlFloors) || 3),
      mod, trees: Number(sg?.lotTrees ?? 0) || 0, strip: !!sg?.lotStrip, cover: (['asfalt', 'beton', 'gazon'] as const).find(c => c === (sg?.lotCover ?? og?.cover)) ?? 'asfalt' };
  }
  /** 09.12 (egasi): alohida «Avtoturargoh» parselida ochiq avtoturargoh — core/openlot (halqa yoki yigʻuvchi yoʻl, variantlar) */
  /** 10.12: avtomobil yoʻllari (mahalliy m): loyiha koʻchalari (piyodadan tashqari, yarim qatnov qismi) va atrof OSM yoʻllari */
  private lotRoads(): { pts: XY[]; hw: number }[] {
    const fr = frame(this.store.doc.origin);
    const own = this.store.doc.streets.map(s => ({ s, prof: profileById(s.profile) })).filter(x => x.prof.cat !== 'piyoda').map(({ s, prof }) => ({ pts: s.axis.map(fr.toLocal), hw: Math.max(2.75, prof.parts.filter(pt => pt.k === 'qatnov').reduce((t, pt) => t + pt.w, 0) / 2) }));
    const osm = (this.ctxMgr.current?.osm.roads ?? []).filter(r => !/footway|path|pedestrian|cycleway|steps/.test(r.cls ?? '')).map(r => ({ pts: r.pts.map(fr.toLocal), hw: Math.max(2.75, (r.w || 7) / 2) }));
    return [...own, ...osm];
  }
  private generateOpenLot(i: number, st: MlSt, quiet = false): number {
    const plan = this.plan(), b = plan.blocks[i], lab = this.blockLabel(i); if (!b || !lab) return 0;
    const fr = frame(this.store.doc.origin), grp = b.parcelId ?? lab.id, name = this.unitName(i);
    // 10.12 (egasi: «atrofdagi yoʻlga ulanishi kerak, hozir alohida turibdi»): chiqish eng yaqin avtomobil yoʻliga qaragan qirrada,
    // chiqishdan yoʻlning qatnov qismigacha kirish yoʻli (6 m) chiziladi
    const A0 = b.rings[0], road = this.lotRoads(), segN = (q: XY, a: XY, c: XY): XY => { const dx = c[0] - a[0], dy = c[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2)) : 0; return [a[0] + t * dx, a[1] + t * dy]; };
    const near = (q: XY) => { let best: { p: XY; d: number; hw: number } | null = null; for (const r of road) for (let k = 1; k < r.pts.length; k++) { const p = segN(q, r.pts[k - 1], r.pts[k]), d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (!best || d - r.hw < best.d - best.hw) best = { p, d, hw: r.hw }; } return best; };
    let exitAt: XY | undefined, bestD = 60;
    A0.forEach((a, k) => { const c = A0[(k + 1) % A0.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]); if (len < 46) return; const q: XY = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], m = near(q); if (m && m.d - m.hw < bestD) { bestD = m.d - m.hw; exitAt = q; } });
    const L = withPN(this.normSet(), () => openLot(A0, { mod: st.mod, trees: st.trees, strip: st.strip, cover: st.cover, ...(exitAt ? { exitAt } : {}) }));
    if (!L) { this.genNotes = [tr('Ochiq avtoturargoh sigʻmadi: uchastka juda tor yoki kichik')]; if (!quiet) { toast(this.genNotes[0]); this.renderPanel(); } return 0; }
    const m = near(L.exit), link: XY[][] = [];
    if (m && m.d - m.hw > 0.3 && m.d < 60) { const len = m.d - m.hw, u: XY = [(m.p[0] - L.exit[0]) / m.d, (m.p[1] - L.exit[1]) / m.d], w: XY = [-u[1] * DRIVE_W / 2, u[0] * DRIVE_W / 2], e: XY = [L.exit[0] + u[0] * len, L.exit[1] + u[1] * len];
      link.push([[L.exit[0] + w[0], L.exit[1] + w[1]], [e[0] + w[0], e[1] + w[1]], [e[0] - w[0], e[1] - w[1]], [L.exit[0] - w[0], L.exit[1] - w[1]]]); }
    const notes = road.length ? (m && m.d < 60 ? [tf('Kirish yoʻli eng yaqin avtomobil yoʻliga ulandi: ${d} m (414-band — chorrahadan 20/50 m ni tekshiring)', { d: fmt(Math.max(0, m.d - m.hw), 1) })] : [tr('Yaqin atrofda (60 m) avtomobil yoʻli topilmadi — kirish eng uzun qirrada')]) : [tr('Avtomobil yoʻli yoʻq — kirish eng uzun qirrada; koʻcha chizilgach avtoturargoh oʻzi qayta joylashadi')];
    const gen = { mlType: 'ochiq', lotMod: st.mod, lotTrees: st.trees, lotStrip: st.strip, lotCover: st.cover }, G = (rs: XY[][]) => rs.map(r => r.map(fr.toGeo));
    this.run(() => this.store.dispatch({ type: 'replaceGroup', grp, ...(b.parcelId ? { parcelGen: gen } : { label: { ...lab, gen } }), sections: [],
      garage: { kind: 'yer_usti', ring: b.rings[0].map(fr.toGeo), levels: 1, spaces: L.n, module: st.mod, stalls: G(L.stalls), aisles: G([...L.aisles, ...L.drive, L.entry, ...L.turns, ...L.fillets, ...link]),
        islands: G([...L.islands, ...L.strips, ...L.corners]), trees: L.trees.map(t => fr.toGeo(t.p)), cover: st.cover, acc: L.acc, sweeps: G(L.sweeps) } }));
    this.mlPick.delete(grp);
    this.genNotes = [...notes, ...L.notes];
    if (!quiet) toast(tf('${n}: ochiq avtoturargoh — ${k} joy', { n: name, k: L.n }));
    return 1;
  }
  private generateParking(i: number, floors: number, quiet = false): number {
    const plan = this.plan(), b = plan.blocks[i], lab = this.blockLabel(i); if (!b || !lab) return 0;
    const fr = frame(this.store.doc.origin), grp = b.parcelId ?? lab.id, m = withPN(this.normSet(), () => mlParking(b.rings[0], floors)), name = this.unitName(i);
    if (!m) { this.genNotes = [tf('Koʻp qavatli avtoturargoh sigʻmadi: chekinish ${s} m bilan kamida ≈ 56 × 25 m toʻrtburchak kerak (pandus, yoʻlaklar, joylar).', { s: ML.setback })]; if (!quiet) { toast(this.genNotes[0]); this.renderPanel(); } return 0; }
    const gen = { mlType: 'kop', mlFloors: m.levels }, G = (rs: XY[][]) => rs.map(r => r.map(fr.toGeo));
    this.run(() => this.store.dispatch({ type: 'replaceGroup', grp, ...(b.parcelId ? { parcelGen: gen } : { label: { ...lab, gen } }),
      sections: [{ footprint: m.ring.map(fr.toGeo), floors: m.levels, nonRes: m.levels, use: 'avtoturargoh', kind: 'parking' }],
      garage: { kind: 'kop_qavatli', ring: m.ring.map(fr.toGeo), levels: m.levels, spaces: m.spaces, module: 'p90', stalls: G(m.stalls), aisles: G(m.aisles), ramps: G(m.ramps), cores: G(m.cores), perFloor: m.perFloor } }));
    this.mlPick.delete(grp); this.placeEntries(grp, true);
    this.genNotes = [tf('Bino ${l} × ${w} m, ${n} qator; pandus ikki yoʻnalishli, ${r} m (qiyalik 18 %, ANDOZA)', { l: fmt(m.L, 1), w: fmt(m.W, 1), n: m.bays, r: fmt(m.rampL, 1) }), ...m.notes];
    if (!quiet) toast(tf('${n}: koʻp qavatli avtoturargoh — ${k} joy', { n: name, k: m.spaces }));
    return 1;
  }
  /**
   * 23.12 (egasi, L7: «ortiqcha uch keyingi seksiyaga oʻtsin»; L2.3 va L7.40 da E ning oʻrta qanoti chizib tashlangan): 8-qadamda uchi rejaga sigʻmagan
   * binolar va umurtqaga yopishgan oʻrta qanotlar haqida ogohlantirish, har biriga bitta tugma (core/fitends). Tugmasiz hech narsa oʻzgarmaydi.
   * endsTried — tugma bosilgan holatdagi binolar: qolganini avtomatik moslab boʻlmaydi, tugma oʻrniga maslahat chiqadi (binolar oʻzgarsa yana taklif qilinadi)
   */
  private endsTried: Project['buildings'] | null = null;
  private endNotes(plans: SecPlan[]): HTMLElement[] {
    const doc = this.store.doc, { ends, wings } = endIssues(doc), out: HTMLElement[] = [], note = (t: string, s: string) => h('div', { class: 'note warn' }, h('b', {}, t), h('div', {}, s));
    if (ends.length) {
      const tried = this.endsTried === doc.buildings;
      out.push(h('div', { class: 'col', id: 'aptEnds' },
        note(tf('Bino uchi rejaga sigʻmagan: ${n} ta bino, ortigʻi ${a} m²', { n: fmt(ends.length), a: fmt(ends.reduce((t, q) => t + q.area, 0)) }),
          tr(tried ? 'Avtomatik moslab boʻlmadi. «Hajmlar» qadamida seksiya uzunligini oʻzgartiring.' : 'Bu qism boʻsh qoladi yoki seksiya tekshiruvdan oʻtmaydi. Chok surilsa, ortiqcha uch qoʻshni seksiyaga oʻtadi; qoʻshnisi yoʻq uch qisqaradi.')),
        tried ? '' : h('button', { class: 'btn btn-sm', id: 'endsFit', style: 'align-self:flex-start', onclick: (e: Event) => this.fitBuildingEnds(e.currentTarget as HTMLButtonElement) }, tr('Bino uchlarini moslash'))));
    }
    if (wings.length) out.push(h('div', { class: 'col', id: 'aptWing' },
      note(tr('Oʻrta qanot rejaga kirmagan'), tr('Qanot asosiy korpusga yopishgan: u yerdagi xonadonlarga yorugʻlik tushirmaydi yoki alohida seksiyaga yetmaydi. Olib tashlansa, hovli kengayadi.')),
      h('div', { class: 'group' }, ...wings.map(q => h('div', { class: 'li' }, h('span', { class: 'k' }, tr(`${plans.findIndex(p => p.bid === q.bid) + 1}-bino, ${fmt(q.area)} m²`)),
        h('button', { class: 'btn btn-sm', onclick: () => { const r = dropWing(this.store.doc, q.bid); if (r) toast([tr('Oʻrta qanot olib tashlandi'), this.reshape(new Map([[q.bid, r]]), tr('Oʻrta qanot olib tashlandi'), false)].filter(Boolean).join(' · ')); } }, tr('Qanotni olib tashlash')))))));
    return out;
  }
  private fitBuildingEnds(btn: HTMLButtonElement): void {
    btn.disabled = true; btn.replaceChildren(kutYoz(tr('Hisoblanmoqda…')));
    setTimeout(() => {   // avval yozuv chiziladi: katta kvartalda hisob 2–4 s
      const doc = this.store.doc, n0 = aptSummary(planApartments(doc)).total, fit = fitEnds(doc), old = new Map(doc.buildings.map(b => [b.id, b.footprint])), rings = new Map(fit.buildings.filter(b => b.footprint !== old.get(b.id)).map(b => [b.id, b.footprint]));
      if (!rings.size) { this.endsTried = doc.buildings; this.renderPanel(); return; }
      const gar = this.reshape(rings, tr('Bino uchlari moslandi'), true);
      const n1 = aptSummary(planApartments(this.store.doc)).total, moved = fit.moves.filter(m => m.to).length, cut = fit.moves.length - moved;
      toast([tr('Bino uchlari moslandi'), moved ? tf('${n} ta chok surildi', { n: fmt(moved) }) : '', cut ? tf('${n} ta bino qisqardi', { n: fmt(cut) }) : '', n1 !== n0 ? tf('xonadonlar soni: ${a} → ${b}', { a: fmt(n0), b: fmt(n1) }) : '', gar].filter(Boolean).join(' · '));
    }, 30);
  }
  /** Binolar konturini bitta amalda almashtiradi; oʻzgargan guruhning yer osti garaji yangi zina-lift oʻrniga qayta moslanadi (kirish joyi oʻzgarmaydi).
   *  auto — avtomatik tuzatish: bino «qoʻlda tahrirlangan» boʻlib qolmaydi. Qaytaradi: garajdagi joylar soni oʻzgargan boʻlsa — xabar qismi */
  private reshape(rings: Map<string, Project['buildings'][number]['footprint']>, lbl: string, auto: boolean): string {
    const joy = (): number => this.store.doc.garages.reduce((t, g) => t + g.spaces, 0), j0 = joy();
    this.run(() => this.store.batch(() => {
      const grps = new Set<string>();
      for (const b of this.store.doc.buildings) { const footprint = rings.get(b.id); if (!footprint) continue; this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { footprint, ...(auto && b.gen ? { gen: b.gen } : {}) } }); if (b.gen?.grp) grps.add(b.gen.grp); }
      for (const g of grps) this.placeEntries(g, true, true);
      if (auto) this.endsTried = this.store.doc.buildings;
    }, lbl));
    const j1 = joy(); return j1 === j0 ? '' : tf('avtoturargoh joylari: ${a} → ${b}', { a: fmt(j0), b: fmt(j1) });
  }
  /** 05.11: avtoturargoh kirish-chiqish (pandus) va shamollatish shaxtalari — avtomatik joylashtirish (core/parkenv) */
  private garageOf(grp: string | null): Garage | null { return grp ? this.store.doc.garages.find(g => g.grp === grp && hasEntryRules(g)) ?? null : null; }
  /** own — kirish va shaxtalar oʻz joyida qoladi, faqat sath rejasi yangi zina-lift tugunlariga moslanadi (bino konturi oʻzgarganda) */
  private placeEntries(grp: string | null, quiet = false, own = false): void {
    const g = this.garageOf(grp); if (!g) return;
    // 08.12: yer osti / stilobat tipik sathi rampa kirishidan ichkariga qayta quriladi; 22.12: hisob — core/garagedoc (generatsiyadagi bilan bir xil, iz oʻzgarmaydi)
    const doc = this.store.doc, fr = frame(doc.origin), plan = (g.kind === 'yer_osti' || g.kind === 'stilobat') && !!g.stalls?.length;
    if (own && !(plan && g.entries?.length)) return;
    const S = plan ? sizeGarage(doc, g, { A: g.ring.map(fr.toLocal), levels: g.levels, fit: g.need ? 'sath' : false, own }) : null;
    const entries = S?.patch?.entries ?? autoEntries(doc, g).map(e => ({ at: fr.toGeo(e.at), kind: e.kind, ...(e.dir != null ? { dir: e.dir } : {}), ...(e.edge ? { edge: true as const } : {}) }));
    if (plan && !S?.patch) { toast(tr('Garaj rejasi chiqmadi: rampa va joylar bu konturga sigʻmaydi, avvalgi reja oʻzgarmadi')); return; }
    if (S && !quiet) toast(S.notes.join(' · '));
    this.run(() => this.store.dispatch({ type: 'updateGarage', id: g.id, patch: { ...S?.patch, entries } }, `gent-${g.id}`));
    if (!quiet) { toast(tf('Kirish-chiqish joylashtirildi: ${n} ta (pandus va shaxtalar)', { n: entries.length })); this.syncHandles(); this.renderPanel(); }
  }
  private entrySection(i: number): HTMLElement | '' {
    const grp = this.mlGrp(i), g = this.garageOf(grp); if (!g) return '';
    const rep = entryReport(this.store.doc, g), ug = isUg(g);
    const EK: Record<string, string> = { chorraha: 'chorraha', bekat: 'bekat', deraza: 'turar / jamoat binosi', hudud: 'taʼlim / davolash hududi', maydoncha: 'dam olish maydonchasi' };
    const rows = rep.map((r, k) => { const w = r.worst; return h('div', { class: 'li', 'data-entry': String(k) }, h('span', { class: 'k' }, r.e.kind === 'rampa' ? tr('Pandus (kirish-chiqish)') : tf('Shamollatish shaxtasi ${n}', { n: k }), h('span', { class: 'sub' }, w ? `${tr(EK[w.kind])} ${fmt(w.d, 1)} m · ≥ ${w.need} m` : tr('yaqin obyekt yoʻq'))),
      h('span', { class: w ? (w.ok ? 'chip ok' : 'chip bad') : 'chip ok' }, w ? (w.ok ? '✓' : '✗') : '✓')); });
    return h('div', { class: 'group', id: 'entBox' },
      h('div', { class: 'li', style: 'flex-wrap:wrap;row-gap:8px' }, h('span', { class: 'k', style: 'flex:1 1 100%' }, h('b', {}, tr('Kirish-chiqish va shamollatish')), h('span', { class: 'sub' }, tr(ug ? '414, 415-bandlar; ShNQ 2.05.07-24, 10-band (oʻz binosi) — belgini sahnada sudrang' : '414-band: chorrahadan 50 / 20 m, bekatdan 5 m — belgini sahnada sudrang'))),
        h('button', { class: 'btn btn-sm', id: 'entAuto', style: 'flex:1 1 100%', onclick: () => this.placeEntries(grp) }, tr('Avtomatik joylashtir'))),
      ...rows,
      ...(rows.length ? [] : [h('div', { class: 't-small', id: 'entNone' }, tr('Kirish nuqtasi qoʻyilmagan — qoidalar «koʻrib chiqish» holatida.'))]),
      ...(ug ? [h('div', { class: 't-small' }, tr('Pandus izi 6 × 3,5 m, shaxta 2 × 2 m, shaxtalar soni — har 2 000 m² ga 1, koʻpi bilan 6 — ANDOZA.'))] : []));
  }
  private parkingSection(i: number): HTMLElement {
    const plan = this.plan(), b = plan.blocks[i], grp = this.mlGrp(i), st = this.mlState(i), doc = this.store.doc;
    const gar = doc.garages.find(g => g.grp === grp && g.kind === 'kop_qavatli');
    const pick = (p: Partial<MlSt>) => { if (grp) this.mlPick.set(grp, { ...st, ...p }); this.renderPanel(); };
    const box = h('div', { class: 'group', id: 'mlPark' },
      // 05.11: 1024 px da yorliq ikkiga notoʻgʻri boʻlinardi — yorliq va tugmalar alohida qatorda
      h('div', { class: 'li', style: 'flex-wrap:wrap;row-gap:8px' }, h('span', { class: 'k', style: 'flex:1 1 100%' }, tr('Avtoturargoh turi'), h('span', { class: 'sub' }, tr('ShNQ 2.07.01-23, 410 va 413-bandlar'))),
        h('div', { class: 'seg sm', id: 'mlType', role: 'group', 'aria-label': tr('Avtoturargoh turi'), style: 'flex:1 1 100%' },
          h('button', { 'data-ptype': 'ochiq', 'aria-pressed': st.t === 'ochiq', onclick: () => pick({ t: 'ochiq' }) }, tr('Ochiq')),
          h('button', { 'data-ptype': 'kop', 'aria-pressed': st.t === 'kop', onclick: () => pick({ t: 'kop' }) }, tr('Koʻp qavatli')))));
    if (st.t === 'ochiq') {
      // 09.12 (egasi): variantlar — joy burchagi, daraxt orolchalari, yashil tasma, qoplama; «Joylashtirish» — core/openlot
      const og = doc.garages.find(g => g.grp === grp && g.kind === 'yer_usti'), green = st.trees > 0 || st.strip, need = lotM2(green);
      const seg = (id: string, label: string, sub: string, items: [string, string, boolean, () => void][]) => h('div', { class: 'li', style: 'flex-wrap:wrap;row-gap:8px' }, h('span', { class: 'k', style: 'flex:1 1 100%' }, tr(label), h('span', { class: 'sub' }, sub)),
        h('div', { class: 'seg sm', id, role: 'group', 'aria-label': tr(label), style: 'flex:1 1 100%' }, ...items.map(([v, n, on, f]) => h('button', { 'data-v': v, 'aria-pressed': on, onclick: f }, n))));
      box.append(
        seg('lotMod', 'Burchak', tr('SHNQ 2.05.07-24, 19-band; joy 2,5 × 5,5 m'), (['p90', 'p60', 'p45'] as const).map(m => [m, PARK_MOD[m].short, st.mod === m, () => pick({ mod: m })])),
        seg('lotTrees', 'Daraxt orolchasi har N joyda', tr('Joylar orasida daraxt orolchasi, qator uchlarida ham — ANDOZA'), ([0, 8, 6, 4] as const).map(n => [String(n), n ? String(n) : tr('Yoʻq'), st.trees === n, () => pick({ trees: n })])),
        seg('lotStrip', 'Yashil tasma', tr('Qatorlar orasida 2 m maysa va daraxtlar'), [['0', tr('Yoʻq'), !st.strip, () => pick({ strip: false })], ['1', tr('Bor'), st.strip, () => pick({ strip: true })]]),
        seg('lotCover', 'Qoplama', tr(st.cover === 'gazon' ? 'Maysali beton panjara: joylarda beton toʻr, kataklarida maysa' : st.cover === 'beton' ? 'Beton plita' : 'SHNQ 2.05.07-24, 52 va 263-bandlar'), [['asfalt', tr('Asfalt'), st.cover === 'asfalt', () => pick({ cover: 'asfalt' })], ['beton', tr('Beton'), st.cover === 'beton', () => pick({ cover: 'beton' })], ['gazon', tr('Maysali'), st.cover === 'gazon', () => pick({ cover: 'gazon' })]]));
      if (og) {
        const A = b?.area ?? 0;
        box.append(h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Sigʻim'), h('span', { class: 'sub' }, tf('413-band: bir joyga ≥ ${a} m² yer', { a: need }))), h('b', { class: 'num', id: 'mlOpen' }, tf('${n} joy · ${a} m²/joy', { n: og.spaces, a: fmt(og.spaces ? A / og.spaces : 0, 1) }))),
          h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Nogironlar uchun joy'), h('span', { class: 'sub' }, tr('411-band: kamida 5 %, kamida 1 — 1-qavatda'))), h('b', { class: 'num' }, String(og.acc?.length ?? pct5(og.spaces)))),
          ...(og.trees?.length ? [h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Daraxtlar')), h('b', { class: 'num', id: 'lotTreesN' }, String(og.trees.length)))] : []));
      } else box.append(h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Ochiq avtoturargoh'), h('span', { class: 'sub' }, tf('${a} m²/joy (413-band)', { a: need }))), h('b', { class: 'num', id: 'mlOpen' }, tf('≈ ${n} joy', { n: Math.floor((b?.area ?? 0) / need) }))),
        h('div', { class: 't-small', id: 'mlHint' }, tr('«Joylashtirish» — halqa yoki yigʻuvchi yoʻl, joylar, daraxt orolchalari; eng koʻp joy beradigan sxema tanlanadi.')));
      if (gar) box.append(h('div', { class: 'note warn' }, tr('Bu parselda koʻp qavatli avtoturargoh qurilgan — «Tozalash» bilan olib tashlang.')));
      return box;
    }
    box.append(h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Qavatlar'), h('span', { class: 'sub' }, tf('413-band: bir joyga ≥ ${a} m² yer', { a: need413(st.f) }))),
      h('div', { class: 'seg sm', id: 'mlFloors', role: 'group', 'aria-label': tr('Qavatlar') }, ...[2, 3, 4, 5].map(f => h('button', { 'data-pfl': f, 'aria-pressed': st.f === f, onclick: () => pick({ f }) }, String(f))))));
    if (gar) {
      const pf = gar.perFloor ?? [], p0 = pf[0] ?? 0, p1 = pf[1] ?? p0, A = b?.area ?? 0;
      box.append(
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Sigʻim'), h('span', { class: 'sub' }, tr('qavat rejasi boʻyicha: pandus, yoʻlaklar, zina-lift tugunlari chiqarilgan; 1-qavatda nazorat punkti')))),
        h('div', { class: 'li' }, h('b', { class: 'num', id: 'mlCap' }, gar.levels > 1 ? tf('1-qavat ${a} + ${n} qavat × ${m} = ${k} joy', { a: p0, n: gar.levels - 1, m: p1, k: gar.spaces }) : tf('Jami ${k} joy', { k: gar.spaces }))),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Yer uchastkasi bir joyga'), h('span', { class: 'sub' }, tf('413-band: ${l} qavatda ≥ ${n} m²', { l: gar.levels, n: need413(gar.levels) }))),
          h('b', { class: 'num', id: 'ml413' }, `${fmt(gar.spaces ? A / gar.spaces : 0, 1)} m²`)),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Nogironlar uchun joy'), h('span', { class: 'sub' }, tr('411-band: kamida 5 %, kamida 1 — 1-qavatda'))), h('b', { class: 'num' }, String(pct5(gar.spaces)))),
        ...(gar.spaces && A / gar.spaces < need413(gar.levels) - 0.05 ? [h('div', { class: 'note warn', id: 'ml413warn' }, tf('413-band boʻyicha bu uchastkada ${l} qavatda koʻpi bilan ${m} joy — qavatni kamaytiring.', { l: gar.levels, m: Math.floor(A / need413(gar.levels)) }))] : []),
        h('div', { class: 't-small' }, tf('Pandus — SHNQ 2.05.07-24, 41-band: qiyalik ≤ 18 % (egri ≤ 13 %), yoʻlak ≥ 3,5 m, tashqi radius ≥ 7,4 m; joy 5,5 × 2,5 m (1-ilova); qavat ${h} m — ANDOZA.', { h: fmt(ML.floorH, 1) })));
      if (st.f !== gar.levels) box.append(h('div', { class: 'note warn' }, tf('Tanlangan ${f} qavat — qayta joylashtiring.', { f: st.f })));
    } else box.append(h('div', { class: 't-small', id: 'mlHint' }, tr('«Joylashtirish» — parsel ichida toʻrtburchak bino, har qavatda pandus, manevr yoʻlagi va joylar.')));
    return box;
  }
  private socialSection(i: number): HTMLElement | '' {
    const t = this.socTarget(i); if (!t) return '';
    const S = SOCIAL[t.use], b = this.plan().blocks[i], key = `${b.parcelId ?? b.labelId ?? String(i)}|${b.use}`;
    const unit0 = S.unit.split('/')[0];
    return h('div', { class: 'col soc', id: 'socBox' }, h('div', { class: 'glabel' }, h('span', {}, `${S.name} — ${tr('avtomat')}`)),
      h('div', { class: 'group' },
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Ehtiyoj'), h('span', { class: 'sub' }, tr('loyiha aholisi, stat.uz'))), h('span', { class: 'v' }, this.normSet() === 'UA' ? `${tr(NOT_DBN)} (${UA_SOC_SRC})` : t.demand ? `${fmt(t.demand)} ${S.unit}` : '—')),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Parsel sigʻimi'), h('span', { class: 'sub' }, t.use === 'maktab' ? '41-jadval' : t.use === 'mtm' ? '543-band' : '45-jadval, taxmin')), h('span', { class: 'v' }, `${fmt(t.plot)} ${S.unit}`)),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Sigʻim'), h('span', { class: 'sub' }, tr(S.unit))), stepper({ id: 'socCap', label: `${tr('Sigʻim')}, ${tr(S.unit)}`, min: 10, max: 5000, step: 10, value: t.cap, onchange: v => { this.socCap[key] = Math.max(10, v); this.renderPanel(); } })),
        h('div', { class: 'li' }, h('span', { class: 'k' }, `m² / ${unit0}`, this.normSet() === 'UA' ? h('span', { class: 'sub' }, tr('DBN da son yoʻq — oʻzingiz kiriting')) : ''), stepper({ id: 'socM2', label: `m²/${unit0}`, min: this.socNoM2(t.use) ? 0 : 4, max: 40, step: 0.5, value: this.socNoM2(t.use) ? 0 : this.socM2[t.use], onchange: v => { this.socM2[t.use] = Math.max(4, v); this.socM2u[t.use] = true; this.renderPanel(); } })),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Qavat'), h('span', { class: 'sub' }, `1–${S.maxFloors}`)), stepper({ id: 'socFl', label: tr('Qavat'), min: 1, max: S.maxFloors, step: 1, value: this.socFloors[t.use], onchange: v => { this.socFloors[t.use] = v; this.renderPanel(); } })),
        // 12-band: korpus oʻlchamlari
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Korpus eni'), h('span', { class: 'sub' }, tf('odatiy ${n} m', { n: MOD_BW[this.socMod[t.use]] }))), stepper({ id: 'socBW', label: tr('Korpus eni'), min: 9, max: 36, step: 0.5, unit: 'm', value: this.socBW[t.use] ?? MOD_BW[this.socMod[t.use]], onchange: v => { this.socBW[t.use] = v === MOD_BW[this.socMod[t.use]] ? null : v; this.renderPanel(); } })),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Eng uzun korpus'), h('span', { class: 'sub' }, tr('0 — cheklovsiz'))), stepper({ id: 'socBL', label: tr('Eng uzun korpus'), min: 0, max: 200, step: 1, unit: 'm', value: this.socBL[t.use], onchange: v => { this.socBL[t.use] = Math.max(0, v); this.renderPanel(); } }))),
      h('div', { class: 'glabel' }, h('span', {}, `${tr('Modul')} · ${S.name.toLowerCase()}`)),
      h('div', { class: S.modules.length > 2 ? 'tiles' : 'tiles c2', role: 'group', 'aria-label': tr('Modul') }, ...S.modules.map(m => h('button', { class: 'tile', 'data-mod': m.id, 'aria-pressed': this.socMod[t.use] === m.id, title: m.note, onclick: () => { this.socMod[t.use] = m.id; this.renderPanel(); }, html: pg('soc', m.id) + `<span>${m.name}</span>` }))),
      h('span', { class: 't-small' }, S.modules.find(m => m.id === this.socMod[t.use])!.note),
      // 06.11 (c62): MTM uchastkasi tarkibi — meʼyor va andoza qayerdan
      ...(t.use === 'mtm' ? [h('span', { class: 't-small', id: 'mtmRules' }, tf('Uchastka — 543-band (40 / 35 m² oʻringa), bino — 33 m² oʻringa (5-ilova), 8–9 ballda 2 qavat (QMQ 2.01.03-19, 3.1-jadval 2-izoh). Guruh — ${n} bola, har guruhga ${p} m² maydoncha soyabon bilan, sport maydoni, xoʻjalik zonasi, koʻkalamzorlik ≥ ${g} % — ANDOZA (544-band ShNQ 2.08.02-23 ga yuboradi — unda bu talablar yoʻq).', { n: MTM.group, p: MTM.play, g: Math.round(MTM.green * 100) }))] : []),
      // 11.11 (c75): maktab binosi hajmi sigʻimdan — umumiy maydon (5-ilova), qavat (QMQ 2.01.03-19 yoki ANDOZA), dogʻ, kerakli uchastka (41-jadval)
      ...(t.use === 'maktab' && !this.socNoM2('maktab') ? (() => { const v = schoolVolume(t.cap, this.store.doc.settings.seismic, this.socFloors.maktab, this.normSet() === 'UA'); return [h('div', { class: 'group', id: 'schVol' },
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Bino umumiy maydoni'), h('span', { class: 'sub' }, tf('${c} oʻrin × ${m} m² — 5-ilova', { c: fmt(v.cap), m: this.socM2.maktab }))), h('b', { class: 'num', 'data-schv': 'gfa' }, `${fmt(v.cap * this.socM2.maktab)} m²`)),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Qavatlar'), h('span', { class: 'sub' }, v.floorsFlag === 'NORMA' ? tr('QMQ 2.01.03-19, 3.1-jadval 2-izoh') : tr('ANDOZA — normada chegara yoʻq'))), h('b', { class: 'num', 'data-schv': 'fl' }, String(v.floors))),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Bino dogʻi'), h('span', { class: 'sub' }, tr('umumiy maydon ÷ qavatlar'))), h('b', { class: 'num', 'data-schv': 'fp' }, `≈ ${fmt(v.cap * this.socM2.maktab / v.floors)} m²`)),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Kerakli uchastka'), h('span', { class: 'sub' }, tf('41-jadval: ${p} m² oʻquvchiga', { p: v.per }))), h('b', { class: 'num', 'data-schv': 'plot' }, `${fmt(v.plot)} m²`)))]; })() : []),
      // 06.11 (c62): maktab / MTM bino maydoni — 5-ilova (5-ustun: 24 / 33 m² oʻringa), «taxmin» emas
      h('span', { class: 't-small' }, t.use === 'poliklinika' ? tf('Qizil chiziqdan ${t.use === \'poliklinika\' ? \'6\' : \'25\'} m (39-jadval), qoʻshni parseldan 6 m. Bino maydoni oʻringa — taxmin (ShNQ 2.08.02-23 da maktab va MTM binosi maydoni berilmagan; xalqaro va MDH tipik loyihalari oraligʻi).', { "t.use === 'poliklinika' ? '6' : '25'": '6' })
        : tr('Qizil chiziqdan 25 m (39-jadval), qoʻshni parseldan 6 m. Bino maydoni oʻringa — 5-ilova (5-ustun): maktab 24 m², MTM 33 m².')));
  }

  /* ===== 6-qadam: Hajmlar (MR-Q2) ===== */
  /** 04.11 (egasi: tahlil varaqlari — qurilish navbati): tanlangan kvartaldagi barcha binolar navbati (qayta generatsiyada saqlanadi) */
  private blockStageRow(): HTMLElement | string {
    const i = this.selBlock, bl = i != null ? this.plan().blocks[i] : null; if (!bl) return '';
    const fr = frame(this.store.doc.origin), ids = this.store.doc.buildings.filter(b => { const r = b.footprint.map(fr.toLocal), c: XY = [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length]; return pointIn(c, bl.rings); });
    if (!ids.length) return '';
    const cur = new Set(ids.map(b => b.stage ?? 1)), one = cur.size === 1 ? [...cur][0] : null;
    const set = (n: number) => this.run(() => { for (const b of ids) this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { stage: n === 1 ? undefined : n } }, 'stage-blk'); });
    return h('div', { class: 'group', id: 'blkStage' }, h('div', { class: 'li', style: 'flex-wrap:wrap;gap:8px' },
      h('span', { class: 'k' }, tr('Qurilish navbati'), h('span', { class: 'sub' }, tf('kvartaldagi ${n} ta bino · «Qurilish navbati» varagʻi', { n: ids.length }))),
      h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Qurilish navbati') }, ...[1, 2, 3, 4, 5].map(n => h('button', { 'aria-pressed': one === n, 'data-bstage': n, onclick: () => set(n) }, String(n))))),
      // 12.11 (eski navbat, 6-band): barcha kvartallar uchun navbatlarni taklif qilish (core/phasing — tashqi chegaradan ichkariga, ijtimoiy birinchi, GFA teng)
      h('div', { class: 'li', style: 'flex-wrap:wrap;gap:8px' },
        h('span', { class: 'k' }, tr('Navbatlarni taklif qilish'), h('span', { class: 'sub' }, tr('barcha kvartallar: chegaradan ichkariga, ijtimoiy obyektlar 1-navbatda, maydon teng'))),
        h('div', { class: 'seg sm', role: 'group', id: 'stageAuto', 'aria-label': tr('Navbatlar soni') }, ...[2, 3, 4, 5].map(n => h('button', { 'data-nstage': n, title: tf('${n} navbat', { n }), onclick: () => this.applyStages(n) }, String(n))))));
  }
  /** 06.12 (B4): taklifni binolarga yozish (n = 1 — hamma 1-navbat); 5-qadam va 10-qadam bitta amal */
  private applyStages(n: number): void {
    const P = n > 1 ? proposeStages(this.store.doc, n).stage : new Map<string, number>();
    this.run(() => {
      for (const b of this.store.doc.buildings) { const st = P.get(b.id) ?? 1; if ((b.stage ?? 1) !== st) this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { stage: st === 1 ? undefined : st } }, 'stage-auto'); }
      // tanlangan son saqlanadi (1 — bitta navbat: taklif qayta ishlamasin)
      const c = this.store.doc.settings.cost ?? {}, fe: FeasSet = { ...(c.feas ?? {}) }, fl: FlowSet = { ...(fe.flow ?? {}), phases: n };
      this.store.dispatch({ type: 'setSettings', patch: { cost: { ...c, feas: { ...fe, flow: fl } } } }, 'stage-auto');
    });
    toast(n > 1 ? tf('${n} navbat taklif qilindi — «Qurilish navbati» varagʻida koʻring', { n }) : tr('Bitta navbat'));
  }
  /** 06.12 (B4, E4): 10-qadam boshi — qurilish navbatlari = iqtisodiy navbatlar. Qoʻlda belgilanmagan boʻlsa taklif oʻzi ishlaydi (`core/phasing stagePlan`);
   *  pul oqimi, «Qurilish navbati» varagʻi va albom shu navbatlardan. Dahani 5-qadamda bosib oʻzgartiriladi. */
  private stagesBlock(body: HTMLElement): void {
    const doc = this.store.doc, E = stagePlan(doc), bs = doc.buildings.filter(b => b.floors > 0);
    if (!bs.length) return;
    const S: FlowSet = doc.settings.cost?.feas?.flow ?? {}, build = typeof S.build === 'number' && S.build >= 1 ? Math.round(S.build) : 2, step = typeof S.step === 'number' && S.step >= 0 ? Math.round(S.step) : build;
    const tot = E.list.reduce((t, x) => t + x.gfa, 0) || 1;
    body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Qurilish navbatlari'))),
      h('div', { class: 'col', id: 'stagesRes', 'data-auto': String(E.auto), 'data-n': String(E.n), style: 'gap:6px' },
        h('div', { class: 'row', style: 'gap:6px;align-items:center' }, h('b', { style: 'font-size:12.5px' }, tf('${n} navbat', { n: E.n })),
          h('span', { class: `chip ${E.auto ? 'na' : ''}`, id: 'stagesSrc', title: E.auto ? tr(STAGE_GFA0.src) : tr('Navbatlar 5-qadamda daha boʻyicha belgilangan') }, tr(E.auto ? 'taklif (P)' : 'qoʻlda'))),
        h('div', { class: 'group' }, ...E.list.map((x, i) => h('div', { class: 'li', 'data-stage': x.st },
          h('span', { class: 'k' }, tf('${n}-navbat', { n: x.st }), h('span', { class: 'sub' }, `${tf('${n} bino', { n: x.n })} · ${tf('${n}-yildan', { n: 1 + i * step })}`)),
          h('b', { class: 'num' }, `${fmt(x.gfa / 1e3, 1)} ${tr('ming m²')} · ${fmt(x.gfa / tot * 100, 0)} %`)))),
        h('div', { class: 'row', style: 'gap:8px;align-items:center' }, h('span', { class: 't-small grow' }, tr('Navbatlar soni')),
          h('div', { class: 'seg sm', role: 'group', id: 'stagesN', 'aria-label': tr('Navbatlar soni') }, ...[1, 2, 3, 4, 5].map(n => h('button', { 'aria-pressed': !E.auto && E.n === n, 'data-nstage': n, title: tf('${n} navbat', { n }), onclick: () => this.applyStages(n) }, String(n))))),
        h('span', { class: 't-small', id: 'stagesNote' }, tr('Taklif: koʻchalar va ijtimoiy obyektlar 1-navbatda, chegaradan ichkariga, maydon teng; sukutda navbatlar soni yalpi maydondan (namuna: bir navbat ≈ 40 ming m²). Dahani 5-qadamda bosib oʻzgartirasiz. Pul oqimi va «Qurilish navbati» varagʻi shu navbatlardan.'))));
  }
  private hajmPanel(body: HTMLElement): void {
    const doc = this.store.doc, fr = frame(doc.origin), plan = this.plan();
    if (this.selBlock != null && !plan.blocks[this.selBlock]) this.selBlock = null;
    this.loadGenFor(this.selBlock);
    const g = this.gen;
    const stp = (id: string, k: string, sub: string, v: number, min: number, max: number, step: number, set: (x: number) => void, unit?: string) =>
      h('div', { class: 'li' }, h('span', { class: 'k' }, k, sub ? h('span', { class: 'sub' }, sub) : ''), stepper({ id, label: k, min, max, step, value: v, unit, onchange: x => { set(x); this.renderPanel(); } }));
    // 14.11 (audit «Hajm»): bitta tanlash joyi — «Daha» yorligʻi + roʻyxat; sahnada bosish — izohda
    body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Daha'))), dropdown({ id: 'genBlock', 'aria-label': tr('Daha'), onchange: v => { this.selBlock = v === '' ? null : Number(v); this.scene.selectBlock(this.selBlock); this.renderPanel(); } },
        [{ value: '', label: tr('Dahani tanlang'), selected: this.selBlock == null },
          ...plan.blocks.map((b, i) => ({ value: String(i), label: `${this.unitName(i)} · ${fmt(b.area / 1e4, 2)} ga`, sub: tr(useDef(b.use).name), selected: i === this.selBlock }))]),
      h('span', { class: 't-small' }, tr('yoki xaritada daha ichini bosing')));
    // 04.11 (egasi: interfeysni soddalashtirish, A): izolyatsiya — «Batafsil» ichida; izolyatsiya yoqiq boʻlsa chiqish tugmasi koʻrinib turadi
    if (this.scene.isolated) body.append(this.isoBtn(this.selBlock));
    const allBtn = () => h('button', { class: 'btn btn-lg', id: 'genAll', title: tr(this.allOwn ? 'Hamma dahalar — har biri oʻz sozlamasi bilan' : 'Hamma dahalar — paneldagi sozlamalar bilan'), onclick: () => void useHeavy('gen').then(ok => { if (!ok) return; let n = 0, bad = 0; const cnt = plan.blocks.length; this.genAllNotes = []; const fx = this.genBatch(() => { for (let i = 0; i < cnt; i++) { try { n += this.generateBlock(i, true, {}, !this.allOwn); } catch (e) { bad++; console.error(`generateBlock ${i}`, e); } } return this.repairNorms(); }); const all = this.genAllNotes; this.genAllNotes = null; this.genFar = null; this.genNotes = [...fx, ...all].slice(0, 14); this.renderPanel(); toast(bad ? tf('${n} seksiya generatsiya qilindi; ${b} kvartalda xato — oʻtkazib yuborildi', { n, b: bad }) : tf('${n} seksiya generatsiya qilindi', { n })); }) }, tr('Hamma dahalarga'));
    const clearBtn = (i: number | null) => h('button', { class: 'btn btn-lg icon-btn', id: 'genClear', title: tr('Tozalash'), 'aria-label': tr('Tozalash'), disabled: i == null, onclick: () => { const u = i != null ? plan.blocks[i] : null, lab = i != null ? this.blockLabel(i) : null; if (u && lab) { const grp = u.parcelId ?? lab.id; this.run(() => this.store.dispatch({ type: 'replaceGroup', grp, sections: [], drop: staleGen(this.store.doc, grp, u.rings[0], []) })); } } }, svgIcon(IC.trash));
    const socI = this.selBlock != null && isSocial(plan.blocks[this.selBlock]?.use ?? '') ? this.selBlock : null;
    const parkI = this.selBlock != null && plan.blocks[this.selBlock]?.use === 'avtoturargoh' ? this.selBlock : null;
    if (parkI != null) {
      const st = this.mlState(parkI);
      body.append(this.parkingSection(parkI), this.entrySection(parkI),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-primary btn-lg grow', id: 'genGo', onclick: () => void useHeavy('gen').then(ok => { if (ok) { if (st.t === 'kop') this.generateParking(parkI, st.f); else this.generateOpenLot(parkI, st); this.renderPanel(); } }) }, tr('Joylashtirish'), this.ptag('gen'))),
        h('div', { class: 'row', id: 'genRow2' }, (() => { const b = allBtn(); b.classList.add('grow'); return b; })(), clearBtn(parkI)));
      if (this.genNotes.length) body.append(h('div', { class: 'note warn', id: 'genNotes' }, ...this.genNotes.map(n => h('div', {}, n))));
    } else if (socI != null) {
      body.append(this.socialSection(socI),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-primary btn-lg grow', id: 'genGo', onclick: () => void useHeavy('gen').then(ok => { if (!ok) return; const k = this.varKey(socI); if (k) this.varSt.set(k.grp, { key: k.key, used: 0, seen: new Set() }); this.gen = { ...this.gen, variant: 0 }; this.generateBlock(socI); this.renderPanel(); }) }, tr('Joylashtirish'), this.ptag('gen')), this.nextBtn()),
        // 18.11: «Boshqa variant» birinchi qatorga — «Hammasi» va tozalash ikkinchisida (turar joy paneli kabi)
        h('div', { class: 'row', id: 'genRow2' }, (() => { const b = allBtn(); b.classList.add('grow'); return b; })(), clearBtn(socI)));
      if (this.genNotes.length) body.append(h('div', { class: 'note warn', id: 'genNotes' }, ...this.genNotes.map(n => h('div', {}, n))));
    } else {
      // parsel funksiyasiga mos tipologiyalar (31.10): mos kelmaydiganlari oʻchiq; tanlangani mos boʻlmasa — birinchi mosi
      const selUse = this.selBlock != null ? plan.blocks[this.selBlock]?.use ?? null : null, okT = selUse ? typoAllowed(selUse) : (Object.keys(TYPO_NAME) as Typology[]);
      if (!okT.includes(g.typology)) g.typology = okT[0];
      const isLow = LOW_T.includes(g.typology); if (isLow) this.lowKind = g.typology as LowKind;
      const ft = h('b', { class: 'num', style: 'min-width:48px;text-align:right' }, (g.far ?? 0) > 0 ? fmt(g.far!, 1) : tr('oʻchiq'));
      // 31.10 (A variant): tanlangan tipologiya — bitta qator, «Almashtirish» bilan ochiladi (plitkalar va id lar oʻzgarmagan)
      const typoPick = h('details', { class: 'typo-pick', id: 'typoPick' },
        h('summary', {}, h('span', { class: 'tp-ic', html: pg('typo', g.typology) }), h('span', { class: 'k' }, h('span', { class: 'sub' }, tf('Tipologiya · ${n} ta', { n: okT.length })), h('b', {}, tr(TYPO_NAME[g.typology]))), h('span', { class: 'btn btn-sm tp-ch' }, tr('Almashtirish'))));
      typoPick.append(
        // tipologiyalar guruhlab (egasi, 31.10: bitta joyda, intuitiv): past qavatli — 1–3 qavat (ShNQ 2.07.01-23, 2-band), uylar qatori shu yerda
        ...TYPO_GROUPS.map(([gname, ks]) => [gname, ks.filter(k => okT.includes(k))] as const).filter(([, ks]) => ks.length).flatMap(([gname, ks]) => [
          h('div', { class: 'glabel' }, h('span', {}, tr(gname)), h('span', {}, gname === 'Past qavatli' ? tr('1–3 qavat') : `${ks.length} ta`)),
          h('div', { class: 'tiles', role: 'group', 'aria-label': tr(gname) }, ...ks.map(k => h('button', { class: 'tile', 'aria-pressed': g.typology === k, 'data-typ': k, title: tr(TYPO_NAME[k]), onclick: () => { g.typology = k; this.openDet.delete('typoPick');   /* tanlangach roʻyxat yopiladi (keepDetails) */ if (LOW_T.includes(k) && g.maxF > 3) { g.maxF = LOW[k as LowKind].floors; g.minF = Math.min(g.minF, g.maxF); } this.renderPanel(); }, html: pg('typo', k) + `<span>${tr(TYPO_SHORT[k])}</span>` })))]));
      // asosiy parametrlar ochiq; qolganlari «Qoʻshimcha» ichida (A variant) — id lar va funksiyalar saqlangan
      const farRow = isLow ? [] : [
        h('div', { class: 'row' }, h('span', { class: 't-small', style: 'flex:none' }, tr('Maqsadli UMN (FAR)')), h('div', { class: 'grow' }, range({ min: 0, max: 6, step: 0.1, value: g.far ?? 0, id: 'gFar', 'aria-label': tr('Maqsadli UMN (FAR)'), oninput: v => { g.far = v; ft.textContent = v > 0 ? fmt(v, 1) : tr('oʻchiq'); } })), ft),
        // 11.11 (L3): «Hammasi — har daha oʻz sozlamasi bilan» yoqiq boʻlsa paneldagi UMN boshqa dahalarga qoʻllanmaydi — aniq aytiladi
        this.allOwn && (g.far ?? 0) > 0 ? h('div', { class: 't-small', id: 'gFarOwn', style: 'color:var(--warn)' }, tr('«Hammasi» har daha oʻz sozlamasi bilan: bu UMN faqat shu dahaga. Hammasiga qoʻllash uchun «Qoʻshimcha» dagi kalitni oʻchiring.')) : '',
        h('span', { class: 't-small' }, tr(g.typology === 'avto' ? 'Avto: < 0,6 yakka uylar · < 1,3 villalar · < 3,5 perimetral blok · ≥ 3,5 blok + minora' : 'Berilsa — qavatlar shu qiymatga yaqinlashtiriladi (eng koʻp qavat — chegara)'))];
      // 04.11 (egasi: interfeysni soddalashtirish, A): ekranda — daha, tipologiya, qavatlar va «Variant taklif qil»; qolgani «Batafsil» ichida (hech biri olib tashlanmagan, id lar saqlangan)
      const isOmb = g.typology === 'ombor', stageEl = this.blockStageRow(), isoEl = this.scene.isolated ? '' : this.isoBtn(this.selBlock);
      const moreN = 1 + (isLow ? 0 : (isOmb ? 5 : 7) + (g.setbackAuto ? 2 : 0) + ((g.parkNorm ?? true) ? 0 : 1) + ((g.parking ?? 'yoq') === 'yer_osti' ? 2 : 0) + (['perimetr', 'blok_minora', 'blok_villa', 'avto'].includes(g.typology) ? 1 : 0) + (g.typology === 'avto' ? 0 : 1)) + 1 + (stageEl ? 1 : 0) + (isoEl ? 1 : 0);
      const more = h('details', { class: 'gen-more', id: 'genMore' }, h('summary', {}, tf('Qoʻshimcha · ${n}', { n: moreN })));
      const seisNote = (() => { const S0 = this.store.doc.settings, lim = lenLimit(S0.construct ?? 'monolit', S0.seismic, this.normSet()); return lim != null && g.secLen > lim ? h('div', { class: 'li', id: 'seisLenNote' }, h('span', { class: 'chip warn' }, h('i'), tf('Seysmik boʻlma ≤ ${l} m', { l: lim })), h('span', { class: 't-small' }, this.normSet() === 'UA' ? tf('${s} ball — generatsiyada seksiya ${l} m bilan cheklanadi (ДБН В.1.1-12:2025, Г.1.3)', { s: S0.seismic, l: lim }) : tf('${s} ball, ${n} — generatsiyada seksiya ${l} m bilan cheklanadi (QMQ 2.01.03-19, 3.1-jadval)', { s: S0.seismic, n: SYS[S0.construct ?? 'monolit'].name, l: lim }))) : ''; })();
      body.append(typoPick,
        ...(isLow || g.typology !== 'avto' ? [] : farRow),
        isLow ? h('div', { class: 'group', id: 'lowFl' },
          stp('gMax', tr('Qavat'), tr('kam qavatli: 1–3 (mansarda bilan), ShNQ 2.07.01-23, 2-band'), g.maxF <= 3 ? g.maxF : LOW[g.typology as LowKind].floors, 1, 3, 1, x => { g.maxF = Math.min(3, x); g.minF = Math.min(g.minF, g.maxF); }),
          // 02.11 (egasi: «yakka uylarda haliyam koʻchalar qurilmayapti»): chuqur kvartalda ichki oʻtish yoʻllari, har ikki qator uchastka orasida
          g.typology !== 'klaster' ? h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Ichki koʻchalar'), h('span', { class: 'sub' }, tr('chuqur kvartalda oʻtish yoʻllari 8 m (338-band) — har ikki qator uchastka orasida, chetdagi koʻchalarga ulanadi'))), sw({ id: 'lowInner', label: tr('Ichki koʻchalar'), on: this.lowInner, onchange: v => { this.lowInner = v; } })) : '') :
        // 02.11: ishlab chiqarish (ombor bloki) — qavat va seksiya sozlamalari maʼnosiz (1 qavat, katta oraliq; oʻlchamlar tur boʻyicha — core/logigen)
        g.typology === 'ombor' ? h('div', { class: 'group', id: 'omborInfo' }, h('div', { class: 'li' }, h('span', { class: 'k' }, tr('1 qavat, katta oraliq'), h('span', { class: 'sub' }, tr(selUse === 'logistika' ? 'bino, apron, dok darvozalar va tirkamalar — logistika turi boʻyicha (ANDOZA)' : 'bino oʻlchami — kvartalga qarab (ANDOZA)'))))) :
        h('div', { class: 'group' },
          stp('gMax', tr('Qavat, eng koʻp'), '1–40', g.maxF, 1, 40, 1, x => { g.maxF = x; g.minF = Math.min(g.minF, x); }),
          stp('gMin', tr('eng kam'), '1–40', g.minF, 1, 40, 1, x => { g.minF = Math.min(x, g.maxF); }),
          ['minora', 'blok_minora', 'avto'].includes(g.typology) ? stp('gTower', tr('Minora qavati'), '9–60', g.towerF ?? 16, 9, 60, 1, x => { g.towerF = x; }) : '',
          seisNote),
        h('div', { class: 'row' },
          h('button', { class: 'btn btn-primary btn-lg grow', id: 'genGo', disabled: this.selBlock == null, onclick: () => { const i = this.selBlock; if (i != null) void useHeavy('gen').then(ok => { if (!ok) return; const k = this.varKey(i); if (k) this.varSt.set(k.grp, { key: k.key, used: 0, seen: new Set() }); this.generateBlock(i); this.renderPanel(); }); } }, tr(this.selBlock == null ? 'Avval dahani tanlang' : 'Variant taklif qil'), this.ptag('gen')),
          // 12.11 (egasi: «yoqmasa — yoqqan variant chiqquncha yangilab generatsiya qiladigan tugma»): har bosilganda keyingi variant
          // (boʻlinish boshqa burchakdan, seksiya uzunligi, balandlik sxemasi — core/generator varyGen/varyScheme); cheklanmagan
          // 18.11 (T0, egasi): bir xil daha va parametrlarda «Boshqa variant» — VARIANT_FREE tagacha bepul (server soʻrovisiz), takror joylashuv oʻtkazib yuboriladi
          this.nextBtn()),
        // 12.11: «Hammasi» va tozalash — ikkinchi qatorda (birinchi qatorga «Boshqa variant» sigʻsin)
        h('div', { class: 'row', id: 'genRow2' }, (() => { const b = allBtn(); b.classList.add('grow'); return b; })(), clearBtn(this.selBlock)),
        isLow ? this.lowRowBox(fr, g.maxF) : '',
        (() => { more.append(isoEl, ...(isLow ? [] : [
          ...(g.typology === 'avto' ? [] : farRow),
          isOmb ? '' : h('div', { class: 'group' },
            stp('gLen', tr('Seksiya uzunligi'), '15–60 m', g.secLen, 15, 60, 1, x => { g.secLen = x; }, 'm'),
            stp('gSty', tr('Stilobat'), tr('qavat'), g.stylobate ?? 0, 0, 3, 1, x => { g.stylobate = x; })),
          h('div', { class: 'group' },
            stp('gDepth', tr('Chuqurlik'), '9–24 m', g.depth, 9, 24, 0.5, x => { g.depth = x; }, 'm'),
            h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Aniq oʻlcham'), h('span', { class: 'sub' }, tr(g.exact ? 'har seksiya aynan uzunlik × chuqurlik; qoldiq — izohda' : 'oʻchiq: qirra teng boʻlaklarga boʻlinadi (uzunlik — moʻljal)'))), sw({ id: 'gExact', label: tr('Aniq oʻlcham'), on: !!g.exact, onchange: v => { g.exact = v; this.renderPanel(); } })),
            h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Chekinish balandlikka qarab'), h('span', { class: 'sub' }, tr(g.setbackAuto ? 'avto: ShNQ 2.07.01-23, 79-band, 2-jadval — koʻcha H × 0,25, qoʻshni H × kʏ / 2' : 'oʻchiq: qoʻlda berilgan chekinish'))), sw({ id: 'gSetAuto', label: tr('Chekinish balandlikka qarab'), on: !!g.setbackAuto, onchange: v => { g.setbackAuto = v; this.renderPanel(); } })),
            ...(g.setbackAuto ? [
              h('div', { class: 'li', style: 'flex-wrap:wrap;row-gap:8px' }, h('span', { class: 'k', style: 'flex:1 1 100%' }, tr('Uchastka chetlari'), h('span', { class: 'sub' }, tr('loyiha koʻchasi boʻlmagan qirralar'))),
                h('div', { class: 'seg', role: 'group', id: 'gSiteEdges', 'aria-label': tr('Uchastka chetlari'), style: 'flex:1 1 100%' }, ...(['kocha', 'qoshni'] as const).map(k => h('button', { 'aria-pressed': this.store.doc.siteEdges === k, 'data-se': k, onclick: () => { g.siteEdges = k; if (this.store.doc.siteEdges !== k) this.run(() => this.store.dispatch({ type: 'setSiteEdges', kind: k })); this.renderPanel(); } }, tr(k === 'kocha' ? 'Koʻcha' : 'Qoʻshni hudud'))))),
                // 22.12 (PR 1098 qoldigʻi): tugma loyihada saqlangan qiymatni koʻrsatadi — tanlanmagan boʻlsa hech biri yonmaydi (generator koʻcha deb oladi,
                // 666-band tekshiruvi «qoʻlda tasdiqlang» deydi); «Koʻcha» bosilsa ham saqlanadi (avval sukut boʻyicha yonib turardi va bosish saqlamasdi)
              stp('gHW', tr('H/W chegarasi'), tr('qoʻshimcha andoza · 0 — oʻchiq'), g.hw ?? SB_HW, 0, 3, 0.1, x => { g.hw = x; }),
              (() => { const a = this.selBlock != null ? this.autoSb(this.selBlock, g) : null; return h('div', { class: 'li', id: 'gSetAutoV' }, h('span', { class: 'k' }, h('b', { class: 'num' }, a ? (a.dMin === a.dMax ? `${fmt(a.dMin, a.dMin % 1 ? 1 : 0)} m` : `${fmt(a.dMin, a.dMin % 1 ? 1 : 0)}–${fmt(a.dMax, a.dMax % 1 ? 1 : 0)} m`) : '—'), h('span', { class: 'sub' }, a ? this.autoSbNote(a) : tr('Kvartalni tanlang — chekinish hisoblanadi')))); })()] :
              [stp('gSet', tr('Chekinish'), '0–20 m', g.setback, 0, 20, 0.5, x => { g.setback = x; }, 'm')]),
            ...((g.parkNorm ?? true) ? [] : [stp('gPL', tr('Yer osti'), tr('sath'), g.parkLevels ?? 1, 1, 4, 1, x => { g.parkLevels = x; })]),
            // 05.11: yer osti avtoturargoh chegarasi kvartal chegarasidan (ANDOZA; 209-band 8-jadval — tarmoqlar sxemasi bilan aniqlansin)
            ...((g.parking ?? 'yoq') === 'yer_osti' ? [
              stp('gUgS', tr('Yer osti: koʻcha tomondan'), tr('ANDOZA · 209-band, 8-jadval'), g.ugStreet ?? UG_STREET, 0, 15, 0.5, x => { g.ugStreet = x; }, 'm'),
              stp('gUgQ', tr('Yer osti: qoʻshni tomondan'), tr('ANDOZA · texnik zaxira'), g.ugSide ?? UG_SIDE, 0, 10, 0.5, x => { g.ugSide = x; }, 'm')] : [])),
          ['perimetr', 'qatorlar', 'blok_minora', 'pogona', 'taroq', 'ochiq', 'uklaster', 'minora', 'avto'].includes(g.typology) && g.norms !== 'intl' && !this.store.doc.settings.recon ? h('div', { class: 'group' }, h('div', { class: 'li', title: g.typology === 'minora' ? tr('Minoralar orasi oʻzgarmaydi (0,6·H ≥ 25 m); insolyatsiya tekshiriladi (22 mart, ≥ 2 soat, kamida 2 fasad) — oʻtmasa janubdagi minora pasaytiriladi') : tr('7-izoh: masofalar yarmiga (2·H → H), keyin insolyatsiya tekshiriladi (22 mart, ≥ 2 soat); oʻtmasa — toʻliq 2·H') }, h('span', { class: 'k' }, g.typology === 'minora' ? tr('Insolyatsiya tekshiruvi') : tr('Insolyatsiya bilan yarim masofa')), sw({ id: 'gInsol', label: g.typology === 'minora' ? tr('Insolyatsiya tekshiruvi') : tr('Insolyatsiya bilan yarim masofa'), on: g.insol !== false, onchange: v => { g.insol = v; this.renderPanel(); } }))) : '',
          ['perimetr', 'pogona', 'blok_minora', 'blok_villa', 'avto'].includes(g.typology) ? h('div', { class: 'group' }, h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Har ~100 m da hovliga oʻtish (6 m)')), sw({ id: 'gPass', label: tr('Har ~100 m da hovliga oʻtish (6 m)'), on: g.passages, onchange: v => { g.passages = v; } }))) : '']),
        h('div', { class: 'glabel' }, h('span', {}, tr('Parkovka'))),
        h('div', { class: 'tiles c4 compact', role: 'group', 'aria-label': tr('Parkovka') }, ...(Object.keys(PARK_NAME) as ParkingKind[]).map(k => h('button', { class: 'tile', 'aria-pressed': (g.parking ?? 'yoq') === k, 'data-park': k, onclick: () => { g.parking = k; this.renderPanel(); }, html: pg('park', k) + `<span>${tr(PARK_NAME[k])}</span>` }))),
        ...((g.parking ?? 'yoq') !== 'yoq' ? [
          h('div', { class: 'glabel' }, h('span', {}, tr('Joylashtirish moduli')), h('span', {}, tr('dizayn-kod 6.3'))),
          h('div', { class: 'tiles c4', role: 'group', 'aria-label': tr('Joylashtirish moduli') }, ...PARK_MODS.map(k => h('button', { class: 'tile', 'aria-pressed': (g.parkModule ?? 'p90') === k, 'data-pmod': k, title: `${tr(PARK_MOD[k].name)}: ${tr(PARK_MOD[k].src)}`, onclick: () => { g.parkModule = k; this.renderPanel(); }, 'aria-label': tr(PARK_MOD[k].name), html: pg('pmod', k) + `<span>${tr(PARK_MOD[k].short)}</span>` }))),
          h('div', { class: 'group' }, h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Joylar soni meʼyor boʻyicha'), h('span', { class: 'sub' }, tr('29-jadval talabi; yer osti sathlari avtomatik'))), sw({ id: 'gPNorm', label: tr('Joylar soni meʼyor boʻyicha'), on: g.parkNorm ?? true, onchange: v => { g.parkNorm = v; this.renderPanel(); } })))] : []),
          // 04.11 (Murad Buildings sinovi, 3-band): «Hammasi» qaysi sozlamalar bilan qurishi
          h('div', { class: 'group', id: 'allOwnRow' }, h('div', { class: 'li' }, h('span', { class: 'k' }, tr('«Hammasi» — har daha oʻz sozlamasi bilan'), h('span', { class: 'sub' }, tr(this.allOwn ? 'Yoqiq: har daha oxirgi marta qurilgan sozlamasi bilan qayta quriladi' : 'Oʻchiq: hamma dahalar paneldagi sozlamalar bilan qayta quriladi (tipologiya daha funksiyasiga mos kelmasa — mosi)'))),
            sw({ id: 'allOwn', label: tr('«Hammasi» — har daha oʻz sozlamasi bilan'), on: this.allOwn, onchange: v => { this.allOwn = v; try { localStorage.setItem('mr-all-own', v ? '1' : '0'); } catch { /* */ } this.renderPanel(); } }))),
          stageEl); return more; })());
      if (this.selBlock != null) { const es = this.entrySection(this.selBlock); if (es) body.append(es); }
      // 10.12 (egasi: izohlar qisqartirilsin): generatsiya izohlari bir qatorga yigʻiladi — birinchi izohning boshi koʻrinadi, hammasi «Batafsil» ostida
      if (this.genNotes.length || this.genFar != null) body.append(h('div', { class: 'note warn', id: 'genNotes' }, ...(this.genFar != null ? [h('div', {}, h('b', {}, `${tr('Parsel UMN')}: ${fmt(this.genFar, 2)}`))] : []),
        ...(this.genNotes.length ? [h('details', { class: 'gen-notes' }, h('summary', {}, genHead(this.genNotes), h('span', { class: 'sp-more' }, tr('Batafsil'))), ...this.genNotes.map(n => h('div', {}, n)))] : [])));
      // 12.11 (egasi): SMZ ichidagi qism — ruxsat etilgan funksiya taklifi
      { const sm = this.smzParts(); if (sm.length) { const ha = sm.reduce((t, x) => t + x.area, 0) / 1e4;
        const opt = (u: Use, t: string, why: string) => h('button', { class: 'btn btn-sm grow', 'data-smzuse': u, title: why, onclick: () => { const n = this.smzAssign(u); toast(n ? tf('SMZ qismi ajratildi: ${n} ta parsel — «${f}». Endi «Hammasi» ni bosing.', { n, f: tr(useDef(u).name) }) : tr('Ajratib boʻlmadi — parsellarni 3-qadamda qoʻlda ajrating.')); this.renderPanel(); } }, tr(t));
        body.append(h('div', { class: 'group', id: 'smzCard' },
          h('div', { class: 'li' }, h('span', { class: 'k' }, h('b', {}, tf('SMZ ichida ${a} ga turar joy hududi', { a: fmt(ha, 2) })), h('span', { class: 'sub' }, tr('Bu qismga uy, maktab, bogʻcha, park qoʻyilmaydi (SanQvaN 0103-25, 12-band). Ruxsat etilgan funksiyaga ajrating:')))),
          h('div', { class: 'row' },
            opt('himoya', 'Koʻkalamzor', tr('SanQvaN 0103-25, 13-band: SMZ ning 40–60 % i koʻkalamzorlashtiriladi')),
            opt('avtoturargoh', 'Avtoturargoh / garaj', tr('TALQIN: 14-band — xavflilik sinfi past obyekt; ShNQ 2.07.01-23, 362-band (temir yoʻl SMZ i) — oʻxshash. Turar uygacha masofa — 3-ilova')),
            opt('logistika', 'Ombor', tr('TALQIN: 14-band — xavflilik sinfi past obyekt; oziq-ovqat ombori taqiq (12-band). Ombor oʻzi ham SMZ hosil qiladi (1-ilova) — qoʻshni turar joy qisqarishi mumkin'))),
          h('span', { class: 't-small' }, tr('Garaj va ombor — TALQIN (normada nomma-nom sanalmagan): sanitariya nazorati bilan kelishiladi.')))); } }
      if (doc.buildings.length) this.secCard(body);
    }
    // binolar soni va tanlangan seksiya
    const sel = doc.buildings.find(b => b.id === this.sel), gens = doc.buildings.filter(b => b.gen).length;
    body.append(h('div', { class: 'group' }, h('div', { class: 'li', id: 'bldSt' }, h('span', { class: 'k' }, h('b', {}, `${doc.buildings.length} ${tr('bino/seksiya')}`), gens ? ` · ${tr('shundan generatsiya')} ${gens}` : '', h('span', { class: 'sub' }, tr('Seksiyani sahnada bosing — qavatini oʻzgartiring yoki oʻchiring.'))))));
    if (sel) {
      // (amalda koʻrinmaydi — bino tanlanganda inspektor panelni egallaydi; kelajakdagi «Loyiha bosqichlari» uchun saqlanadi)
      const kind = sel.gen ? (({ burchak: 'Burchak seksiyasi', oddiy: 'Oddiy seksiya', qator: 'Qator seksiyasi', uy: 'Yakka uy', taunhaus: 'Taunhaus', villa: 'Villa', minora: 'Minora', stilobat: 'Stilobat' } as Record<string, string>)[sel.gen.kind] ?? 'Seksiya') : 'Bino';
      body.append(h('div', { class: 'group' }, h('div', { class: 'li', 'aria-selected': true, 'data-bid': sel.id },
        h('span', { class: 'k' }, `${tr(kind)} · ${sel.floors} ${tr('qavat')}${sel.nonRes ? ` (${sel.nonRes} ${tr('noturar')})` : ''}`),
        h('button', { class: 'btn btn-sm icon-btn', title: tr('Qavat −'), 'aria-label': tr('Qavat −'), id: 'flMinus', onclick: () => this.run(() => this.store.dispatch({ type: 'updateBuilding', id: sel.id, patch: { floors: sel.floors - 1 } }, 'fl-' + sel.id)) }, '−'),
        h('button', { class: 'btn btn-sm icon-btn', title: tr('Qavat +'), 'aria-label': tr('Qavat +'), id: 'flPlus', onclick: () => this.run(() => this.store.dispatch({ type: 'updateBuilding', id: sel.id, patch: { floors: sel.floors + 1 } }, 'fl-' + sel.id)) }, '+'),
        h('button', { class: 'btn btn-sm icon-btn btn-ghost', title: tr('Oʻchirish'), 'aria-label': tr('Oʻchirish'), onclick: () => this.store.dispatch({ type: 'removeBuilding', id: sel.id }) }, svgIcon(IC.x)))));
    }
    // qoʻlda chizish
    const fl = h('input', { type: 'number', class: 'input', min: 1, max: 60, value: this.floors, id: 'fl', 'aria-label': tr('Qavatlar') }) as HTMLInputElement;
    const nr = h('input', { type: 'number', class: 'input', min: 0, max: 10, value: this.nonRes, id: 'nr', 'aria-label': tr('Noturar pastki') }) as HTMLInputElement;
    fl.onchange = () => { this.floors = Math.max(1, Math.min(60, Math.round(Number(fl.value) || 1))); };
    nr.onchange = () => { this.nonRes = Math.max(0, Math.min(10, Math.round(Number(nr.value) || 0))); };
    const drawing = this.tool instanceof RectTool, drawingP = this.tool instanceof PolygonTool && this.step.id === 'hajm', drawingA = this.tool instanceof AxisTool, drawingS = this.tool instanceof StripTool;
    const addB = (r: XY[]) => { this.run(() => this.store.dispatch({ type: 'addBuilding', footprint: r.map(fr.toGeo), floors: this.floors, nonRes: this.nonRes })); this.el.hint.textContent = this.tool?.hint ?? ''; };
    body.append(h('details', { class: 'how manual', open: drawing || drawingP || drawingA || drawingS || !gens }, h('summary', {}, svgIcon(IC.pencil), tr('Qoʻlda bino chizish')),
      h('div', { class: 'col' },
        h('div', { class: 'row2' }, h('div', { class: 'field' }, h('label', {}, tr('Qavatlar')), fl), h('div', { class: 'field' }, h('label', {}, tr('Noturar pastki')), nr)),
        h('div', { class: 'row', style: 'flex-wrap:wrap' },
          // oʻq boʻylab (egasi, 30.10): burilgan uchastkada koʻchaga parallel bino — fasad chizigʻi + chuqurlik; keyingi binolar uchun asbob qoladi
          h('button', { class: drawingA ? 'btn btn-primary grow' : 'btn grow', style: 'min-width:118px', id: 'drawAxis', title: tr('Fasad chizigʻini chizing — toʻrtburchak shu yoʻnalishda, berilgan chuqurlikda quriladi'), onclick: () => drawingA ? this.setTool(null) : this.setTool(new AxisTool(this.scene, r => { addB(r); this.renderPanel(); }, toast, { depth: () => this.axisDepth, guide: p => this.edgeDir(p) })) }, ...(drawingA ? [tr('Toʻxtatish')] : icl(IC.plus, tr('Oʻq boʻylab')))),
          h('button', { class: drawing ? 'btn btn-primary grow' : 'btn grow', style: 'min-width:118px', id: 'drawBld', onclick: () => drawing ? this.setTool(null) : this.setTool(new RectTool(this.scene, r => {
            this.run(() => this.store.dispatch({ type: 'addBuilding', footprint: r.map(fr.toGeo), floors: this.floors, nonRes: this.nonRes }));
            this.el.hint.textContent = this.tool?.hint ?? '';
          }, toast)) }, ...(drawing ? [tr('Toʻxtatish')] : icl(IC.plus, tr('Toʻrtburchak')))),
          h('button', { class: drawingP ? 'btn btn-primary grow' : 'btn grow', style: 'min-width:118px', id: 'drawPoly', title: tr('Erkin shakl: nuqtalarni bosing, birinchi nuqta yoki Enter — yopish'), onclick: () => drawingP ? this.endTool() : this.setTool(new PolygonTool(this.scene, r => {
            this.run(() => this.store.dispatch({ type: 'addBuilding', footprint: r.map(fr.toGeo), floors: this.floors, nonRes: this.nonRes }));
            this.setTool(new PolygonTool(this.scene, r2 => { this.run(() => this.store.dispatch({ type: 'addBuilding', footprint: r2.map(fr.toGeo), floors: this.floors, nonRes: this.nonRes })); }, toast, 20));
          }, toast, 20)) }, ...(drawingP ? [tr('Toʻxtatish')] : icl(IC.plus, tr('Erkin shakl')))),
          // 05.11 (egasi): chiziq boʻylab ulangan seksiyalar — oʻq chiziladi, har segment D chuqurlikdagi seksiya (core/stripline)
          h('button', { class: drawingS ? 'btn btn-primary grow' : 'btn grow', style: 'min-width:118px', id: 'drawStrip', title: tr('Seksiyalar oʻqini siniq chiziq bilan chizing — burilishlarda umumiy devor bilan ulangan seksiyalar quriladi'), onclick: () => drawingS ? this.endTool() : this.setTool(this.stripTool()) }, ...(drawingS ? icl(IC.check, tr('Chizishni tugatish')) : icl(IC.plus, tr('Chiziq boʻylab'))))),
        drawingA ? this.axisRow() : drawingS ? this.stripRow() : drawingP || drawing ? this.dimRow(drawing) : '',
        h('span', { class: 't-small' }, tr('Uchlar va qirralarga yopishadi (Shift — oʻchiq). Kesma uzunligi chiziqda koʻrinadi.')))));
  }
  /**
   * Past qavatli uylar qatori chiziq boʻylab (egasi, 31.10): chiziq (koʻcha oʻqi yoki qurilish chizigʻi) chiziladi — bir yoki ikki
   * tomoniga avval uchastkalar, keyin uylar (core/lowrise: 74, 75, 100, 101-band; Strelka 3-bob). Chekinish — chiziqdan uchastka
   * boshigacha (koʻcha oʻqi boʻlsa — yarim eni). Koʻcha koridori va mavjud binolar ustiga tushgan uchastkalar olinmaydi.
   */
  private lowKind: LowKind = 'taunhaus';
  private lowSide: 1 | -1 | 0 = 1;
  private lowOff = 0;
  /** 02.11 (egasi): qator chizigʻi boʻylab kirish koʻchasi (oʻtish yoʻli 8 m) va eng yaqin koʻchaga ulanish — sukut yoqiq */
  private lowStreet = true;
  /** 02.11: yakka / juft / taunhaus / hovli generatsiyasida chuqur kvartalga ichki koʻchalar (sukut — yoqilgan) */
  private lowInner = true;
  private lowRowBox(fr: ReturnType<typeof frame>, floorsMax = 3): HTMLElement {
    const drawingL = this.tool instanceof LineTool && this.step.id === 'hajm';
    const seg = <T extends string | number>(id: string, label: string, opts: [T, string][], cur: T, set: (v: T) => void) => h('div', { class: 'seg sm', id, role: 'group', 'aria-label': tr(label) }, ...opts.map(([v, n]) => h('button', { 'data-v': String(v), 'aria-pressed': cur === v, onclick: () => { set(v); this.renderPanel(); } }, tr(n))));
    const off = h('input', { type: 'number', class: 'input', id: 'lowOff', min: 0, max: 30, step: '0.5', value: this.lowOff, 'aria-label': tr('Chiziqdan chekinish, m') }) as HTMLInputElement;
    off.onchange = () => { const v = Number(String(off.value).replace(',', '.')); this.lowOff = Number.isFinite(v) ? Math.max(0, Math.min(30, v)) : 0; };
    const P = lowP(this.lowKind);
    const place = (line: XY[]) => {
      const doc = this.store.doc, plan = this.plan(), sides: (1 | -1)[] = this.lowSide === 0 ? [1, -1] : [this.lowSide];
      // toʻsiq — koʻcha koridorlari va qoʻlda chizilgan binolar; avtomatik (generatsiya) binolar yangi uylar bilan almashtiriladi (31.10)
      const blockers = [...plan.corridors.flatMap(p => p.map(r => r)), ...doc.buildings.filter(b => !b.gen).map(b => b.footprint.map(fr.toLocal))];
      const hit = (r: XY[]) => blockers.some(q => q.length >= 3 && (r.some(p => pointIn(p, [q])) || q.some(p => pointIn(p, [r]))));
      const site = doc.site ? doc.site.rings[0].map(fr.toLocal) : null;
      const along = (sd: 1 | -1, off: number) => withPN(this.normSet(), () => lowriseAlong(off > 0 ? offsetLine(line, sd * off) : line, sd, this.lowKind, site, floorsMax <= 3 ? floorsMax : undefined, (this.normSet() === 'UA' ? uaLowFire(doc) : lowFireNeed(doc)))).filter(hh => !hit(hh.plot.map(p => [p[0] * 0.98 + hh.ring[0][0] * 0.02, p[1] * 0.98 + hh.ring[0][1] * 0.02] as XY)) && !hit(hh.ring));
      // chiziq koʻcha oʻqi yoki qizil chiziq ustida boʻlsa — chekinish 0 da hamma uchastka koridorga tushadi: chekinish avtomatik oshiriladi
      // 02.11: kirish koʻchasi — chiziq mavjud koʻcha ustida boʻlmasa, shu chiziq boʻylab oʻtish yoʻli (338-band) va uchi eng yaqin koʻchaga (≤ 120 m)
      const access = this.lowStreet ? accessStreet(line, plan.corridors, [...doc.streets.map(st => st.axis.map(fr.toLocal)), ...this.ctxRoads().map(rd => rd.pts.map(q => fr.toLocal(q)))], profileWidth(profileById('otish-8'))) : null;
      const base = access ? access.half + 0.5 : 0;
      const houses = sides.flatMap(sd => { for (const off of this.lowOff > 0 ? [base + this.lowOff] : [base, base + 2, base + 4, base + 6, base + 8, base + 10, base + 13, base + 16, base + 20]) { const r = along(sd, off); if (r.length) return r; } return []; });
      if (!houses.length) { toast(tr('Chiziq boʻylab uy sigʻmadi — chiziq qisqa yoki koʻcha / bino ustiga tushadi')); return; }
      const grp = uid('qator_'), drop = staleGen(doc, grp, [], houses.map(hh => hh.plot));
      this.run(() => {
        if (access) this.store.dispatch({ type: 'addStreet', axis: access.axis.map(fr.toGeo), profile: 'otish-8' });
        this.store.dispatch({ type: 'replaceGroup', grp, drop, sections: houses.map(hh => ({ footprint: hh.ring.map(fr.toGeo), floors: hh.floors, nonRes: 0, use: 'turar' as Use, kind: hh.kind, plot: hh.plot.map(fr.toGeo), ...(hh.joint ? { joint: true } : {}) })) });
      });
      toast(access ? tf('${n} ta uy va kirish koʻchasi (oʻtish yoʻli 8 m${c}) qoʻyildi', { n: houses.length, c: access.linked ? tr(', mavjud koʻchaga ulandi') : '' }) : tf('${n} ta uy chiziq boʻylab qoʻyildi', { n: houses.length }));
      if (this.tool) this.el.hint.textContent = this.tool.hint;
    };
    // uy turi — yuqoridagi tipologiya tugmasi (takrorlanmaydi, 31.10)
    return h('div', { class: 'group', id: 'lowRow' }, h('div', { class: 'li' }, h('span', { class: 'k' }, h('b', {}, tr('Chiziq boʻylab qator')), h('span', { class: 'sub' }, tr('Koʻcha oʻqi yoki qurilish chizigʻini chizing — bir yoki ikki tomoniga uchastkalar va uylar')))),
      h('div', { class: 'col', style: 'padding:0 12px 12px' },
        seg<1 | -1 | 0>('lowSide', 'Tomon', [[1, 'Chapga'], [-1, 'Oʻngga'], [0, 'Ikkala tomon']], this.lowSide, v => { this.lowSide = v; }),
        h('div', { class: 'li', style: 'padding:0' }, h('span', { class: 'k' }, tr('Kirish koʻchasi'), h('span', { class: 'sub' }, tr('chiziq boʻylab oʻtish yoʻli 8 m (338-band), eng yaqin koʻchaga ulanadi'))), sw({ id: 'lowStreet', label: tr('Kirish koʻchasi'), on: this.lowStreet, onchange: v => { this.lowStreet = v; } })),
        h('div', { class: 'field' }, h('label', {}, tr('Chiziqdan chekinish, m')), off),
        h('span', { class: 't-small' }, (this.normSet() === 'UA'
          ? `${tr('Uchastka')} ${P.plotW} × ${P.plotD} m (≥ ${P.minPlot} m², ДБН Б.2.2-12:2019, табл. 6.6)${P.side ? ` · ${P.side} m (п. 6.1.41)` : ''}`
          : this.lowKind === 'yakka'
          ? tf('Uchastka ${w} × ${d} m (≥ 400 m², 75-band), oldi ${f} m, yon 3 m (100-band)', { w: P.plotW, d: P.plotD, f: P.front })
          : this.lowKind === 'taunhaus' ? tf('Blok eni ${w} m, uchastka ≥ 200 m² (74-band), qator ≤ 15 uy va ≤ 100 m, oraliq ${g} m (Strelka)', { w: P.plotW, g: P.gap })
          : this.lowKind === 'juft' ? tf('Ikki xonadonli uy: uchastka ${w} × ${d} m, umumiy devor (101-band), tashqi yon 3 m, juftlar orasi 6 m', { w: P.plotW, d: P.plotD })
          : this.lowKind === 'klaster' ? tf('Klaster: modul ${w} × ${d} m (Kingo), berk koʻcha ${g} m, hovli quyoshga ochiq', { w: P.plotW, d: P.plotD, g: P.gap })
          : tf('Hovli uy: uchastka ${w} × ${d} m, L shakl uy chegarada (101-band), hovli ichkarida, qoʻshnigacha 7 m', { w: P.plotW, d: P.plotD })) + ' · ' + tf('qavatlar: ${n}', { n: floorsMax <= 3 ? floorsMax : P.floors })),
        h('button', { class: drawingL ? 'btn btn-primary' : 'btn', id: 'lowDraw', onclick: () => drawingL ? this.endTool() : this.setTool(new LineTool(this.scene, r => place(r), toast, p => p, 'Uylar qatori chizigʻi: nuqtalarni bosing · 2× bosish yoki Enter — qoʻyish · Esc — bekor')) }, ...(drawingL ? icl(IC.check, tr('Chizishni tugatish')) : icl(IC.plus, tr('Chiziq chizish'))))));
  }
  /** «Oʻq boʻylab» chuqurligi (m): paneldagi maydon; boshlangʻich — generator chuqurligi */
  private axisDepth = 15;
  /** chiziq boʻylab seksiyalar: boʻlak uzunligi — generator seksiya uzunligi va seysmik boʻlma chegarasi (QMQ 2.01.03-19, 3.1-jadval) */
  private stripMax(): number { const S = this.store.doc.settings, lim = lenLimit(S.construct ?? 'monolit', S.seismic, this.normSet()); return Math.min(this.gen.secLen || 30, lim ?? Infinity); }
  private stripTool(): StripTool {
    const fr = frame(this.store.doc.origin);
    return new StripTool(this.scene, line => {
      const r = stripSections(line, this.axisDepth, this.stripMax());
      if (r.err) { toast(tr(r.err)); return; }
      const key = `strip-${Date.now()}`;
      this.run(() => { for (const g of r.rings) this.store.dispatch({ type: 'addBuilding', footprint: g.map(fr.toGeo), floors: this.floors, nonRes: this.nonRes }, key); });
      toast(tf('${n} ta seksiya qoʻshildi (chuqurligi ${d} m)', { n: r.rings.length, d: String(this.axisDepth).replace('.', ',') }));
      this.el.hint.textContent = this.tool?.hint ?? '';
    }, toast, line => stripSections(line, this.axisDepth, this.stripMax()).rings);
  }
  private stripRow(): HTMLElement {
    const dep = h('input', { type: 'number', class: 'input', id: 'stripDepth', placeholder: '15', step: '0.5', min: 4, 'aria-label': tr('Chuqurlik, m'), value: String(this.axisDepth) }) as HTMLInputElement;
    dep.onchange = () => { const d = Number(String(dep.value).replace(',', '.')); if (Number.isFinite(d) && d >= 4 && d <= 40) this.axisDepth = d; };
    const ml = this.stripMax();
    return h('div', { class: 'col', id: 'stripRow' },
      h('div', { class: 'row2' }, h('div', { class: 'field' }, h('label', {}, tr('Chuqurlik, m')), dep)),
      h('span', { class: 't-small' }, Number.isFinite(ml) ? tf('Segment ${l} m dan uzun boʻlsa — teng seksiyalarga boʻlinadi (seksiya uzunligi va seysmik boʻlma). Uzunlikni yozib Enter — keyingi nuqta.', { l: String(Math.round(ml * 10) / 10).replace('.', ',') }) : tr('Uzunlikni yozib Enter — keyingi nuqta.')));
  }
  private axisRow(): HTMLElement {
    const num = (id: string, ph: string, label: string, v = '') => h('input', { type: 'number', class: 'input', id, placeholder: ph, step: '0.5', 'aria-label': label, value: v }) as HTMLInputElement;
    const val = (i: HTMLInputElement) => { const v = Number(String(i.value).replace(',', '.')); return i.value !== '' && Number.isFinite(v) ? v : null; };
    const after = () => { if (this.tool) this.el.hint.textContent = this.tool.hint; };
    const len = num('axisLen', '32', tr('Uzunlik, m')), ang = num('axisAng', tr('kursor'), tr('Burchak, °')), dep = num('axisDepth', '15', tr('Chuqurlik, m'), String(this.axisDepth));
    dep.onchange = () => { const d = val(dep); if (d && d >= 4) this.axisDepth = d; };
    const go = () => {
      const tt = this.tool; if (!(tt instanceof AxisTool)) return;
      const d = val(dep); if (d && d >= 4) this.axisDepth = d;
      if (tt.stage === 1) { const L = val(len); if (!(L && L > 0)) { toast(tr('Uzunlikni kiriting')); return; } if (tt.placeLen(L, val(ang))) { len.value = ''; if (d) tt.placeDepth(d); } }
      else if (tt.stage === 2) { if (!d) { toast(tr('Chuqurlikni kiriting')); return; } tt.placeDepth(d); }
      else toast(tr('Avval sahnada fasad chizigʻining boshini bosing'));
      after();
    };
    for (const i of [len, ang, dep]) i.onkeydown = e => { if (e.key === 'Enter') go(); };
    return h('div', { class: 'col', id: 'dimBox' }, h('div', { class: 'row', style: 'align-items:flex-end;flex-wrap:wrap' },
      h('div', { class: 'field grow', style: 'min-width:76px' }, h('label', {}, tr('Uzunlik')), h('span', { class: 'unit' }, len, h('span', {}, 'm'))),
      h('div', { class: 'field grow', style: 'min-width:76px' }, h('label', {}, tr('Burchak')), h('span', { class: 'unit' }, ang, h('span', {}, '°'))),
      h('div', { class: 'field grow', style: 'min-width:76px' }, h('label', {}, tr('Chuqurlik')), h('span', { class: 'unit' }, dep, h('span', {}, 'm'))),
      h('button', { class: 'btn', id: 'axisPut', onclick: go }, tr('Qoʻyish'))),
      h('span', { class: 't-small' }, tr('Fasad chizigʻi: boshini bosing, oxirini bosing (yaqin qirraga parallel yopishadi) yoki uzunlikni kiriting; keyin kursor bilan tomon va chuqurlik — yoki chuqurlikni kiriting. Sahnada «32<45», «15» yoki «32x15» yozib Enter ham boʻladi.')));
  }
  /** Nuqtaga eng yaqin qirra (uchastka, bino, koʻcha oʻqi; 25 m gacha) yoʻnalishi, ° — chizish burchagi shunga yopishadi */
  private edgeDir(p: XY): number | null {
    const doc = this.store.doc, fr = frame(doc.origin);
    let best: number | null = null, bd = 25;
    const seg = (a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (L2 < 1) return; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)), d = Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]); if (d < bd) { bd = d; best = Math.atan2(dy, dx) * 180 / Math.PI; } };
    if (doc.site) for (const r0 of doc.site.rings) { const r = r0.map(fr.toLocal); for (let i = 0; i < r.length; i++) seg(r[i], r[(i + 1) % r.length]); }
    for (const b of doc.buildings) { const r = b.footprint.map(fr.toLocal); for (let i = 0; i < r.length; i++) seg(r[i], r[(i + 1) % r.length]); }
    for (const st of doc.streets) { const r = st.axis.map(fr.toLocal); for (let i = 1; i < r.length; i++) seg(r[i - 1], r[i]); }
    for (const rd of this.ctxRoads()) { const r = rd.pts.map(fr.toLocal); for (let i = 1; i < r.length; i++) seg(r[i - 1], r[i]); }
    return best;
  }
  /**
   * Oʻlcham bilan chizish (egasi, 25.10): erkin shaklda — keyingi tomon uzunligi va ixtiyoriy burchak; toʻrtburchakda — eni × boʻyi.
   * Klaviaturada ham: sahnada yozib Enter («32», «32<90», «32x18»).
   */
  private dimRow(rect: boolean): HTMLElement {
    const num = (id: string, ph: string, label: string) => h('input', { type: 'number', class: 'input', id, placeholder: ph, step: '0.1', 'aria-label': label }) as HTMLInputElement;
    const val = (i: HTMLInputElement) => { const v = Number(String(i.value).replace(',', '.')); return i.value !== '' && Number.isFinite(v) ? v : null; };
    const after = () => { if (this.tool) this.el.hint.textContent = this.tool.hint; };
    if (rect) {
      const w = num('rectW', '32', tr('Eni, m')), hh = num('rectH', '18', tr('Boʻyi, m'));
      const go = () => { const a = val(w), b = val(hh); if (!(a && b && a > 0 && b > 0)) { toast(tr('Eni va boʻyini kiriting')); return; } const tt = this.tool; if (tt instanceof RectTool) tt.placeWH(a, b); after(); };
      hh.onkeydown = e => { if (e.key === 'Enter') go(); };
      return h('div', { class: 'col', id: 'dimBox' }, h('div', { class: 'row', style: 'align-items:flex-end' },
        h('div', { class: 'field grow' }, h('label', {}, tr('Eni')), h('span', { class: 'unit' }, w, h('span', {}, 'm'))),
        h('div', { class: 'field grow' }, h('label', {}, tr('Boʻyi')), h('span', { class: 'unit' }, hh, h('span', {}, 'm'))),
        h('button', { class: 'btn', id: 'rectPut', onclick: go }, tr('Qoʻyish'))),
        h('span', { class: 't-small' }, tr('Avval sahnada birinchi burchakni bosing — toʻrtburchak kursor tomonga shu oʻlchamda quriladi. Sahnada «32x18» yozib Enter ham boʻladi.')));
    }
    const len = num('drawLen', '32', tr('Tomon uzunligi, m')), ang = num('drawAng', tr('kursor'), tr('Burchak, °'));
    const go = () => { const L = val(len); if (!(L && L > 0)) { toast(tr('Tomon uzunligini kiriting')); return; } const tt = this.tool; if (tt instanceof PolygonTool && tt.addSide(L, val(ang))) { len.value = ''; len.focus(); } after(); };
    len.onkeydown = e => { if (e.key === 'Enter') go(); }; ang.onkeydown = e => { if (e.key === 'Enter') go(); };
    return h('div', { class: 'col', id: 'dimBox' }, h('div', { class: 'row', style: 'align-items:flex-end' },
      h('div', { class: 'field grow' }, h('label', {}, tr('Keyingi tomon')), h('span', { class: 'unit' }, len, h('span', {}, 'm'))),
      h('div', { class: 'field grow' }, h('label', {}, tr('Burchak')), h('span', { class: 'unit' }, ang, h('span', {}, '°'))),
      h('button', { class: 'btn', id: 'drawAdd', onclick: go }, tr('Qoʻshish'))),
      h('span', { class: 't-small' }, tr('Birinchi nuqtani sahnada bosing, keyin tomonlarni oʻlcham bilan qoʻshing: yoʻnalish — kursor tomon yoki burchak (0° — sharq, 90° — shimol). Sahnada «32» yoki «32<90» yozib Enter ham boʻladi. Yopish — Enter yoki birinchi nuqtani bosish.')));
  }

  /* ---------- 2-bosqich: koʻchalar, parsellar, yashil ---------- */
  private plan(): PlanGeo {
    const d = this.store.doc;
    if (this.planCache?.doc !== d) this.planCache = { doc: d, plan: computePlan(d) };
    return this.planCache.plan;
  }

  /**
   * 22.11 (egasi: «kesim grafikasi Koʻchasozdagidek chiroyli emas»): koʻcha kesimi — Koʻchasoz B chizmasi bilan (kochasoz/kssection).
   * Koʻchasoz bir marta yuklanguncha (va chizib boʻlmasa) — avvalgi sxema.
   */
  private secView(p: Profile, w: number): HTMLElement {
    const el = h('div', { class: 'secsvg', html: sectionSvg(p.parts, w, 0, true, false) });
    void import('../kochasoz/kssection').then(m => m.ksSectionSvg(p)).then(svg => { if (svg) { el.innerHTML = svg; el.classList.add('ks'); } }, () => { /* sxema qoladi */ });
    return el;
  }
  /** Koʻcha kesimi — katta koʻrinishda (pastdagi oyna) */
  private openSection(p: Profile): void {
    const d = this.el.drawer;
    d.replaceChildren(h('div', { class: 'dhead' }, h('h3', {}, `${p.name} · ${fmt(profileWidth(p), 1)} m`), h('button', { class: 'ib sm', 'aria-label': 'Yopish', onclick: () => { d.hidden = true; } }, svgIcon(IC.x))),
      h('p', { class: 'muted' }, `${CATS[p.cat].name} · ${p.note}`),
      this.secView(p, 900),
      h('div', { class: 'list' }, ...p.parts.map(x => h('div', { class: 'it' }, h('i', { class: 'sw', style: `background:${({ trotuar: '#ECE9E2', yashil: '#D9E6CC', ajratuvchi: '#D9E6CC', velo: '#CDE2D4', parkovka: '#DDDCD8', qatnov: '#DDDCD8', avtobus: '#E8DDD7', tramvay: '#E8DDD7' } as Record<string, string>)[x.k]}` }), h('span', { class: 'grow' }, `${PART_NAME[x.k]}${x.lanes && x.lanes > 1 ? ` · ${x.lanes} qator` : ''}`), h('b', { class: 'num' }, `${fmt(x.w, 2)} m`)))));
    d.hidden = false; d.dataset.kind = 'section';
  }
  /**
   * Yopishish (privyazka): binolar va uchastka uchlariga (≤ 2 m), qirralariga (≤ 1,2 m), koʻcha qizil chiziqlari va oʻqlariga;
   * Shift bosilganda — oʻchiq. Belgisi sahnada: qizil halqa — uch, koʻk — qirra.
   */
  private shiftDown = false;
  /** 05.11: devor sudralayotganda (yoki hozirgina sudralgan) — raqam yozib aniq oʻlcham; true — tugma ishlatildi */
  private dragKeys: ((e: KeyboardEvent) => boolean) | null = null;
  private lastHint = '';
  private snapPt(p: XY, mark = false): XY {
    if (this.shiftDown) { if (mark) this.scene.setSnapMark(null); return p; }
    const doc = this.store.doc, fr = frame(doc.origin), rings: XY[][] = [];
    for (const b of doc.buildings) rings.push(b.footprint.map(fr.toLocal));
    if (doc.site) for (const r of doc.site.rings) rings.push(r.map(fr.toLocal));
    const open: XY[][] = doc.streets.map(st => st.axis.map(fr.toLocal));
    let best: XY = p, bd = 2, kind: 'uch' | 'qirra' = 'uch';
    for (const r of [...rings, ...open]) for (const v of r) { const d = Math.hypot(v[0] - p[0], v[1] - p[1]); if (d < bd) { bd = d; best = v; } }
    if (bd >= 2) {
      let ed = 1.2;
      const seg = (a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)), q: XY = [a[0] + t * dx, a[1] + t * dy], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < ed) { ed = d; best = q; kind = 'qirra'; } };
      for (const r of rings) for (let i = 0; i < r.length; i++) seg(r[i], r[(i + 1) % r.length]);
      for (const r of open) for (let i = 1; i < r.length; i++) seg(r[i - 1], r[i]);
      if (ed >= 1.2) { if (mark) this.scene.setSnapMark(null); return p; }
    }
    if (mark) this.scene.setSnapMark(best, kind);
    return best;
  }

  /**
   * Koʻcha uchini mavjud koʻchaga yopishtirish — chorrahalar ulanishi uchun:
   * 1) loyiha koʻchalari oʻqi (≤ 6 m); 2) atrofdagi (OSM) yoʻllar oʻqi — yoʻl qatnov qismi ichida yoki chetidan ≤ 6 m bosilsa.
   * Shift — oʻchiq. Sahnada belgi: qizil halqa — uch, koʻk — oʻqdagi nuqta.
   */
  private snapStreet = (p: XY, skip?: string): XY => {
    if (this.shiftDown) { this.scene.setSnapMark(null); return p; }
    const doc = this.store.doc, fr = frame(doc.origin); let best: XY = p, bd = Infinity, kind: 'uch' | 'qirra' = 'uch';
    /** a — oʻq; tol — oʻqqa masofa chegarasi, vTol — uchga */
    const near = (a: XY[], tol: number, vTol: number): void => {
      for (const v of a) { const d = Math.hypot(v[0] - p[0], v[1] - p[1]); if (d <= vTol && d < bd) { bd = d; best = v; kind = 'uch'; } }
      for (let i = 1; i < a.length; i++) {
        const u = a[i - 1], w = a[i], dx = w[0] - u[0], dy = w[1] - u[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / L2));
        const q: XY = [u[0] + t * dx, u[1] + t * dy], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d <= tol && d < bd - 1.5) { bd = d; best = q; kind = 'qirra'; }
      }
    };
    // 05.11: loyiha koʻchasi boʻgʻini/uchi — 8 m gacha (ANDOZA): tugun bir necha metr chetda qolib, chorraha ikkiga boʻlinmasin
    for (const st of doc.streets) if (st.id !== skip) near(st.axis.map(fr.toLocal), 6, 8);
    if (best === p) {
      const b = this.ctxMgr.current, adopted = new Set([...doc.streets.map(x => x.osm), ...(doc.removedRoads ?? [])]);
      if (b && doc.context.loaded && doc.context.layers.roads) {
        const rr = this.ctxRoads().filter(r => !adopted.has(r.id) && !/^(footway|path|cycleway|steps|track|bridleway|corridor|pedestrian)$/.test(r.cls)), rs = rr.map(r => r.pts.map(fr.toLocal));
        // 05.11: OSM chorraha tuguni (≥ 2 yoʻl umumiy nuqtasi) 8 m ichida — oʻq boʻylab nuqtadan ustun (ANDOZA): loyiha tuguni kesishmaning oʻzida boʻlsin
        const cnt = new Map<string, { n: number; p: XY }>(), k = (q: XY) => `${Math.round(q[0] * 2)},${Math.round(q[1] * 2)}`;
        for (const a of rs) for (const q of new Map(a.map(q => [k(q), q])).values()) { const e = cnt.get(k(q)) ?? { n: 0, p: q }; e.n++; cnt.set(k(q), e); }
        let jd = 8, jp: XY | null = null;
        for (const e of cnt.values()) if (e.n >= 2) { const dd = Math.hypot(e.p[0] - p[0], e.p[1] - p[1]); if (dd <= jd) { jd = dd; jp = e.p; } }
        if (jp) { best = jp; bd = jd; kind = 'uch'; }
        else rr.forEach((r, i) => near(rs[i], r.w / 2 + 6, 8));
      }
    }
    // 02.12: shahar bosh rejasi qizil chiziq koridori ichida — oʻq koridor oʻrtasiga (boshqa koʻcha / yoʻlga yopishmagan boʻlsa)
    if (best === p) { const c = snapToCorridor(p, this.corridors()); if (c) { best = c.p; kind = 'qirra'; } }
    this.scene.setSnapMark(best === p ? null : best, kind);
    return best;
  };

  /** 02.12: shahar bosh rejasi qizil chiziq koridorlari (mahalliy metr); qatlam yoʻq, oʻchiq yoki koridor toifasi oʻchirilgan — [] */
  private corrKey = ''; private corrVal: Corridor[] = [];
  private corridors(): Corridor[] {
    const doc = this.store.doc, m = (doc.userLayers ?? []).find(isGenplanLayer), fs = m ? this.ul.data.get(m.id) : undefined;
    const on = !!m && m.visible && !!m.cats.find(c => c.v === GP_STREET_LABEL)?.on;
    const key = on && fs ? `${m!.id}|${m!.added}|${fs.length}|${doc.origin.join(',')}` : '';
    if (key === this.corrKey) return this.corrVal;
    const fr = frame(doc.origin);
    this.corrKey = key; this.corrVal = key ? fs!.filter(f => f.p.zona === GP_STREET_LABEL && f.polys?.length).map(f => f.polys!.map(pl => pl.map(r => r.map(fr.toLocal)))) : [];
    return this.corrVal;
  }
  /** 2-qadamda qizil chiziqlar sahnada (ingichka qizil tasma) */
  private showRedLines(): void {
    const segs: { a: XY; b: XY; color: number }[] = [];
    for (const c of this.corridors()) for (const pl of c) for (const r of pl) for (let i = 0; i < r.length; i++) segs.push({ a: r[i], b: r[(i + 1) % r.length], color: 0xe60000 });
    this.scene.setNetMap(segs.length ? segs : null, [], 0.4);
  }

  /** p nuqtadagi loyiha koʻchasi (profil kengligi ichida) */
  private streetAt(p: XY): string | null {
    const fr = frame(this.store.doc.origin);
    const hit = this.store.doc.streets.find(st => { const a = st.axis.map(fr.toLocal), w = profileWidth(profileById(st.profile)) / 2; for (let i = 1; i < a.length; i++) { const u = a[i - 1], v = a[i], dx = v[0] - u[0], dy = v[1] - u[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / L2)); if (Math.hypot(u[0] + t * dx - p[0], u[1] + t * dy - p[1]) <= w) return true; } return false; });
    return hit?.id ?? null;
  }
  /**
   * Tutqichlar (sudrash bilan tahrirlash): qadam va tanlovga koʻra — koʻcha oʻqi (Koʻchalar), uchastka chegarasi (Uchastka),
   * parsel chegarasi (Parsellar), bino oyoq izi (Hajmlar). closed — halqa; apply — yangi nuqtalar hujjatga; floor — qavat tutqichi (bino tepasida).
   */
  private handleSet(): { id: string; pts: XY[]; closed: boolean; min: number; street?: boolean; /** alohida nuqtalar: oraliq tutqichi va qoʻshish yoʻq */ points?: boolean; apply: (pts: XY[], key: string) => void; floor?: { c: XY; z: number; bid: string } } | null {
    const doc = this.store.doc, fr = frame(doc.origin); if (this.tool) return null;
    const st = this.step.id;
    if (st === 'kocha' && !this.selStreet && this.osmPick) { const o = this.osmPick;
      return { id: `osm${o.id}`, pts: o.pts.map(fr.toLocal), closed: false, min: 2, apply: (pts, key) => { const g = pts.map(fr.toGeo), parts = this.osmParts(o.id); parts[o.part ?? 0] = g; this.run(() => this.store.dispatch({ type: 'setRoadEdit', id: o.id, parts }, key)); o.pts = g; this.scene.setPreview(pts); } }; }
    if (st === 'kocha') { const s = doc.streets.find(x => x.id === this.selStreet); if (!s) return null;
      return { id: s.id, pts: s.axis.map(fr.toLocal), closed: false, min: 2, street: true, apply: (pts, key) => { const prev = this.plan(); this.run(() => this.store.dispatch({ type: 'updateStreet', id: s.id, patch: { axis: pts.map(fr.toGeo) } }, key)); this.regenAfterStreets(prev); } }; }
    if (st === 'uchastka' && doc.site) { const r = doc.site.rings;
      return { id: 'site', pts: r[0].map(fr.toLocal), closed: true, min: 3, apply: (pts, key) => { const rr = [pts.map(fr.toGeo), ...r.slice(1)]; this.run(() => this.store.dispatch({ type: 'setSite', rings: rr }, key)); } }; }
    if (st === 'parsel' && this.selBlock != null) { const b = this.plan().blocks[this.selBlock], pc = b?.parcelId ? doc.parcels.find(p => p.id === b.parcelId) : null; if (!pc) return null;
      return { id: pc.id, pts: pc.rings[0].map(fr.toLocal), closed: true, min: 3, apply: (pts, key) => { this.run(() => this.store.dispatch({ type: 'updateParcel', id: pc.id, patch: { rings: [pts.map(fr.toGeo), ...pc.rings.slice(1)] } }, key)); this.regenLot(pc.id); } }; }
    if (st === 'hajm' && !this.sel && !this.tool && this.selBlock != null) {
      // 05.11: avtoturargoh kirish-chiqish va shaxta nuqtalari — alohida tutqichlar (oraliq nuqtasi yoʻq)
      const g = this.garageOf(this.mlGrp(this.selBlock)); if (!g || !g.entries?.length) return null;
      return { id: `ent-${g.id}`, pts: g.entries.map(e => fr.toLocal(e.at)), closed: false, min: 1, points: true, apply: (pts, key) => this.run(() => this.store.dispatch({ type: 'updateGarage', id: g.id, patch: { entries: g.entries!.map((e, k) => pts[k] ? { ...e, at: fr.toGeo(pts[k]) } : e).filter((_, k) => k < pts.length) } }, key)) };
    }
    if (st === 'hajm' && this.sel && this.dragMode !== 'yoq') { const b = doc.buildings.find(x => x.id === this.sel); if (!b || this.qulfli(b)) return null;
      const r = b.footprint.map(fr.toLocal), LV = bLevels(doc.settings, b), base = Math.min(...r.map(p => this.scene.H(p[0], p[1]))) + LV.z0;
      const c: XY = [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];
      return { id: b.id, pts: r, closed: true, min: 3, floor: { c, z: base + LV.h + 1.5, bid: b.id }, apply: (pts, key) => this.run(() => this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { footprint: pts.map(fr.toGeo) } }, key)) }; }
    return null;
  }
  private syncHandles(): void {
    const hs = this.handleSet();
    if (!hs) { this.scene.setHandles([]); return; }
    const a = hs.pts, n = a.length, mids: XY[] = [];
    if (!hs.points) for (let i = 1; i < n + (hs.closed ? 1 : 0); i++) { const p = a[i - 1], q = a[i % n]; mids.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); }
    this.scene.setHandles(a, mids, hs.floor ? { c: hs.floor.c, z: hs.floor.z } : null, this.selVtx != null && this.selVtx < n && !hs.closed ? a[this.selVtx] : null);
  }
  /** ekrandagi (x, y) ga eng yaqin tutqich: i — nuqta indeksi; ins — oraliqdan yangi nuqta; floor — qavat tutqichi */
  private handleAt(x: number, y: number): { i: number; ins: boolean; floor?: boolean } | null {
    const hs = this.handleSet(); if (!hs) return null;
    const a = hs.pts, n = a.length; let best: { i: number; ins: boolean; floor?: boolean } | null = null, bd = 12;
    const test = (p: XY, z: number, i: number, ins: boolean, tol: number, floor = false) => { const s2 = this.scene.toScreen(p[0], p[1], z), d = Math.hypot(s2.x - x, s2.y - y); if (d < Math.min(bd, tol)) { bd = d; best = { i, ins, floor }; } };
    if (hs.floor) test(hs.floor.c, hs.floor.z, -1, false, 14, true);
    a.forEach((p, i) => test(p, this.scene.H(p[0], p[1]) + 0.8, i, false, 12));
    if (!hs.points) for (let i = 1; i < n + (hs.closed ? 1 : 0); i++) { const p = a[i - 1], q = a[i % n], m: XY = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; test(m, this.scene.H(m[0], m[1]) + 0.8, i, true, 9); }
    return best;
  }

  /** mavjud yoʻlning joriy boʻlaklari (tahrir boʻlmasa — asl geometriya) */
  private osmParts(id: number): LngLat[][] {
    const e = this.store.doc.roadEdits?.find(x => x.id === id); if (e) return e.parts.map(p => p.slice());
    const r = this.ctxMgr.current?.osm.roads.find(x => x.id === id); return r ? [r.pts.slice()] : [];
  }
  /** Tanlangan nuqtaga amal (31.10): loyiha koʻchasi yoki mavjud yoʻl */
  private vtxApply(op: VtxOp): void {
    const i = this.selVtx, doc = this.store.doc, fr = frame(doc.origin); if (i == null) return;
    const NO: Record<VtxOp, string> = { del: 'Kamida 2 nuqta qolishi kerak', cutHead: 'Bu — boshlangʻich nuqta', cutTail: 'Bu — oxirgi nuqta', split: 'Chetdagi nuqtada boʻlib boʻlmaydi', dropSeg: 'Bu — oxirgi nuqta' };
    const st = doc.streets.find(x => x.id === this.selStreet);
    if (st) {
      const res = vtxOp(st.axis, i, op); if (!res) { toast(tr(NO[op])); return; }
      const prev = this.plan();
      this.run(() => {
        if (!res.length) { this.store.dispatch({ type: 'removeStreet', id: st.id }); return; }
        this.store.dispatch({ type: 'updateStreet', id: st.id, patch: { axis: res[0], ends: undefined } });
        for (const a of res.slice(1)) this.store.dispatch({ type: 'addStreet', axis: a, profile: st.profile });
      });
      this.selVtx = op === 'del' ? Math.min(i, (res[0]?.length ?? 1) - 1) : null;
      this.regenAfterStreets(prev); this.syncHandles(); this.renderPanel(); return;
    }
    const o = this.osmPick; if (!o) return;
    const res = vtxOp(o.pts, i, op); if (!res) { toast(tr(NO[op])); return; }
    const parts = this.osmParts(o.id), k = o.part ?? 0; parts.splice(k, 1, ...res);
    this.run(() => {
      if (parts.length) this.store.dispatch({ type: 'setRoadEdit', id: o.id, parts });
      else { this.store.dispatch({ type: 'setRoadEdit', id: o.id, parts: null }); this.store.dispatch({ type: 'setRemovedRoads', ids: [...(this.store.doc.removedRoads ?? []), o.id] }); }
    });
    if (op === 'del' && res[0]) { o.pts = res[0]; this.selVtx = Math.min(i, res[0].length - 1); this.scene.setPreview(res[0].map(fr.toLocal)); }
    else { this.osmPick = null; this.selVtx = null; this.scene.setPreview([]); }
    this.syncHandles(); this.renderPanel(); toast(tr('Yoʻl tahrirlandi · Ctrl+Z — qaytarish'));
  }
  /** Oraliqni olib tashlash (31.10): koʻcha / mavjud yoʻl ustida ikki nuqta bosiladi — orasi olib tashlanadi. 22.12: roʻyxat qatorida va mavjud koʻcha kartasida — bitta amal */
  private kesilmoqda(): boolean { return this.tool instanceof ClickTool && this.tool.hint.startsWith(tr('Olib tashlanadigan oraliq')); }
  private kesish(): void {
    if (this.kesilmoqda()) { this.setTool(null); return; }
    let a: XY | null = null;
    this.setTool(new ClickTool(tr('Olib tashlanadigan oraliq: yoʻl ustida boshini, keyin oxirini bosing · Esc — bekor'), xy => {
      if (!a) { a = xy; this.scene.setSnapMark(xy); toast(tr('Endi oraliqning oxirini bosing')); return; }
      const b = xy; this.scene.setSnapMark(null); this.setTool(null); this.cutRoad(a, b);
    }));
  }
  private cutRoad(a: XY, b: XY): void {
    const doc = this.store.doc, fr = frame(doc.origin), st = doc.streets.find(x => x.id === this.selStreet);
    if (st) {
      const res = cutBetween(st.axis.map(fr.toLocal), a, b).map(p => p.map(fr.toGeo)), prev = this.plan();
      this.run(() => {
        if (!res.length) { this.store.dispatch({ type: 'removeStreet', id: st.id }); return; }
        this.store.dispatch({ type: 'updateStreet', id: st.id, patch: { axis: res[0], ends: undefined } });
        for (const p of res.slice(1)) this.store.dispatch({ type: 'addStreet', axis: p, profile: st.profile });
      });
      this.selVtx = null; this.regenAfterStreets(prev); this.syncHandles(); this.renderPanel(); toast(tr('Yoʻl tahrirlandi · Ctrl+Z — qaytarish')); return;
    }
    const o = this.osmPick; if (!o) return;
    const res = cutBetween(o.pts.map(fr.toLocal), a, b).map(p => p.map(fr.toGeo)), parts = this.osmParts(o.id); parts.splice(o.part ?? 0, 1, ...res);
    this.run(() => {
      if (parts.length) this.store.dispatch({ type: 'setRoadEdit', id: o.id, parts });
      else { this.store.dispatch({ type: 'setRoadEdit', id: o.id, parts: null }); this.store.dispatch({ type: 'setRemovedRoads', ids: [...(this.store.doc.removedRoads ?? []), o.id] }); }
    });
    this.osmPick = null; this.selVtx = null; this.scene.setPreview([]); this.syncHandles(); this.renderPanel(); toast(tr('Yoʻl tahrirlandi · Ctrl+Z — qaytarish'));
  }
  /** atrofdagi (OSM) yoʻlni olib tashlash — masalan, uchastka ichidagi kichik koʻcha */
  private removeOsmRoad(id: number): void {
    this.run(() => this.store.dispatch({ type: 'setRemovedRoads', ids: [...(this.store.doc.removedRoads ?? []), id] }));
    this.osmPick = null; this.scene.setPreview([]); this.renderPanel(); toast('Yoʻl olib tashlandi · Ctrl+Z — qaytarish');
  }

  /* ---------- koʻcha toʻri generatori (uchastka → bloklar) ---------- */
  private grid: GridParams = { ...DEFAULT_GRID };
  private gridPreset = 'barselona';
  private gridVar = 0;
  /** toʻr qoʻllashda uchastkani kesib oʻtgan mavjud koʻchalar saqlanadi (loyihaga olinadi, toʻr ular orasiga) */
  private gridKeep = true;
  /** 13.11 (egasi): toʻr mavjud yoʻllar davomiga moslashadi (core/roadstubs → GridParams.anchors) */
  private gridFit = true;
  /** toʻr qoʻllashda uchastka perimetri boʻylab koʻcha (qizil chiziq — uchastka chegarasi) */
  private gridPerim = false;
  private gridPerimProf = 'mahalla-15';

  /** Uchastkani kesib oʻtgan mavjud (OSM) avtomobil yoʻllari: kontekst kvadratiga qirqilgan oʻq, mos profil va koridor yarmi */
  private siteRoads(): { osm: number; axis: XY[]; profile: string; half: number }[] {
    const doc = this.store.doc, b = this.ctxMgr.current; if (!b || !doc.site || !doc.context.loaded) return [];
    const fr = frame(doc.origin), site = doc.site.rings[0].map(fr.toLocal), R = doc.context.radius;
    const skip = new Set([...doc.streets.map(x => x.osm), ...(doc.removedRoads ?? [])]);
    const NOT = /^(footway|path|cycleway|steps|track|bridleway|corridor|pedestrian|construction|proposed|platform|raceway)$/;
    const out: { osm: number; axis: XY[]; profile: string; half: number }[] = [];
    for (const r of this.ctxRoads()) {
      if (skip.has(r.id) || NOT.test(r.cls) || (r.cls === 'service' && /driveway|parking_aisle|drive-through|emergency_access/.test(r.sub ?? ''))) continue;
      const loc = r.pts.map(fr.toLocal); if (!lineHitsRing(loc, site)) continue;
      const axis = clipLine(loc, -R, -R, R, R).sort((a, c) => c.length - a.length)[0] ?? loc; if (axis.length < 2) continue;
      const profile = profileForOsm(r.cls); out.push({ osm: r.id, axis, profile, half: profileWidth(profileById(profile)) / 2 });
    }
    return out;
  }
  private compOpen = true;
  /** Insolyatsiya kompasi (egasi, 30.10): toʻr burchagini insolyatsiya boʻyicha tanlash — SanQvaN 0102-25, 94–95 (22.03–22.09, 2 soat uzluksiz), 15-band (gʻarb 200–290°) */
  private compassMemo: { key: string; c: Compass } | null = null;
  private compassBox(site: XY[], g: GridParams): HTMLElement {
    const doc = this.store.doc, H = Math.max(6, Math.round(this.gen.maxF * doc.settings.floorHeight)), ua = this.normSet() === 'UA', need = ua ? UA_SUN_H : 2, key = `${doc.origin.map(v => v.toFixed(3)).join(',')}|${H}|${need}`;   // Ukraina: ДСП 173-96, п. 4.6 — 2,5 soat; gʻarb taqiqi DBN da yoʻq
    if (this.compassMemo?.key !== key) this.compassMemo = { key, c: insolCompass(doc.origin[1], doc.origin[0], { H, need }) };
    const avto = autoAngle(site), qoy = (v: number): void => { g.angle = v ? avto + v : null; this.gridVar = 0; };
    return torKompas({ c: this.compassMemo.c, need, ua, avto, v: this.torBurchak(site),
      sur: v => { qoy(v); this.torSoya(gridStreets(site, g)); }, qoy: () => { this.torSoya(null); this.renderPanel(); },
      mos: deg => { g.angle = deg; this.gridVar = 0; this.renderPanel(); } });
  }
  /** Toʻrning avtomatik burchakdan burilishi, ° */
  private torBurchak(site: XY[]): number { return this.grid.angle == null ? 0 : burama(Math.round(this.grid.angle - autoAngle(site))); }
  /** Toʻr tanlovi ustiga borilganda yoki kompas burilganda — koʻchalari sahnada, haqiqiy joyida (qoʻllanmaguncha faqat chiziq) */
  private torSoya(sts: GridStreet[] | null): void { this.tugun?.reja(sts && sts.map(q => ({ l: q.axis, asosiy: !!q.main }))); }
  private gridThumb(site: XY[], g: GridParams, w = 112, hh = 80): string {
    const xs = site.map(p => p[0]), ys = site.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const k = Math.min((w - 8) / Math.max(1, x1 - x0), (hh - 8) / Math.max(1, y1 - y0)), ox = (w - (x1 - x0) * k) / 2, oy = (hh - (y1 - y0) * k) / 2;
    const P = (p: XY) => `${(ox + (p[0] - x0) * k).toFixed(1)},${(oy + (y1 - p[1]) * k).toFixed(1)}`;
    const lines = gridStreets(site, g).map(st => `<path class="${st.main ? 'gt-a' : 'gt-b'}" d="M${P(st.axis[0])}L${P(st.axis[1])}"/>`).join('');
    return `<svg class="gt" viewBox="0 0 ${w} ${hh}" width="${w}" height="${hh}"><path class="gt-u" d="M${site.map(P).join('L')}Z"/>${lines}</svg>`;
  }
  /** Toʻr yorligʻi: blok moduli, oʻlcham, joylashuv varianti, burilish, profillar, qoʻllash */
  private gridPanel(body: HTMLElement): void {
    const doc = this.store.doc, fr = frame(doc.origin), site = doc.site!.rings[0].map(fr.toLocal), g = this.grid;
    const has = doc.streets.some(s => s.gen === 'grid');
    const box = h('div', { class: 'col', id: 'gridBox' });
    // 13.11 (egasi): chegarada toʻxtagan mavjud yoʻllar — toʻr ularning davomi ustidan oʻtadi, burchak eng muhimiga moslanadi
    const stubAll = this.stubs(), stubs = this.gridFit ? stubAll : [];
    const anchors: GridAnchor[] = stubs.map(x => { const a = x.axis[0], b = x.axis[x.axis.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { p: a, d: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] as XY, profile: x.profile }; });
    const gB: GridParams = anchors.length ? { ...g, angle: g.angle ?? anchorAngle(anchors), anchors } : g;
    const vars = gridVariants(site, gB);
    const roads = this.siteRoads(), keep = this.gridKeep ? roads : [];
    // saqlanadiganlar: yangi olinadigan mavjud koʻchalar + loyihadagi toʻrdan boshqa koʻchalar (avval olingan yoki qoʻlda chizilgan), uchastkani kesib oʻtsa
    const ownAll = doc.streets.filter(st => st.gen !== 'grid').map(st => ({ axis: st.axis.map(fr.toLocal), half: profileWidth(profileById(st.profile)) / 2 })).filter(st => lineHitsRing(st.axis, site));
    const pHalf = profileWidth(profileById(this.gridPerimProf)) / 2, perim = this.gridPerim ? perimeterAxis(site, pHalf) : null;
    const keepC = [...keep.map(r => ({ axis: r.axis, half: r.half })), ...(this.gridKeep ? ownAll : []), ...(perim ? [{ axis: perim, half: pHalf }] : [])];
    // 04.11 (egasi): saqlanadigan cheklov obyektlari (qabriston, issiqxona …) ustidan toʻr oʻtmaydi — kontur asosiy koʻcha yarim kengligiga kengaytiriladi
    const avoidG = (() => { const ls = (doc.limits ?? []).filter(l => isActive(l) && l.kind !== 'elu' && l.rings?.[0]); if (!ls.length) return [] as MultiPolygon; const hw = profileWidth(profileById(g.profiles.main)) / 2;
      try { const parts = ls.map(l => bufferLocal(l.rings![0].map(fr.toLocal), hw, true)); return safeUnion(parts); } catch { return [] as MultiPolygon; } })();
    const apply = () => {
      const v = vars[this.gridVar] ?? vars[0], sts: GridStreet[] = gridStreetsAround(site, keepC, v.g, avoidG);
      // davomlarning uchastkadan tashqaridagi qismi (mavjud yoʻl uchigacha) va toʻrga mos kelmagan davomlar — oʻz holicha
      for (const [i, x] of stubs.entries()) {
        const ax = x.axis, segs = anchorAligned(anchors[i].d, v.g.angle ?? 0) ? outside(ax[0], ax[ax.length - 1], site) : [ax];
        for (const sg of segs) if (Math.hypot(sg[1][0] - sg[0][0], sg[1][1] - sg[0][1]) >= 2) sts.push({ axis: sg, profile: x.profile, main: true });
      }
      if (!sts.length && !keepC.length) { toast(tr('Uchastka tanlangan modul uchun kichik — modulni kichraytiring')); return; }
      /* toʻr va uchlarni yoʻllarga ulash — bitta buyruq: sahna, panel va hisob bir marta qayta quriladi, tarixda bitta qadam */
      const pAx = perim ? perimeterAxis(site, pHalf, sts.flatMap(st => [st.axis[0], st.axis[st.axis.length - 1]])) : null;   // birikish — toʻr uchlaridan uzoqda
      const all = pAx ? [{ axis: pAx, profile: this.gridPerimProf }, ...sts] : sts;
      const cmd: Extract<Command, { type: 'setGridStreets' }> = { type: 'setGridStreets', streets: all.map(st => ({ id: uid('s_'), axis: st.axis.map(fr.toGeo), profile: st.profile })), adopt: keep.map(r => ({ id: uid('s_'), axis: r.axis.map(fr.toGeo), profile: r.profile, osm: r.osm })) };
      let n = 0; this.run(() => { const r = this.streetEndPatches(applyCmd(this.store.doc, cmd)); n = r.n; this.store.dispatch({ ...cmd, patches: r.patches }); }); toast(`${sts.length + (perim ? 1 : 0)} ${tr('ta koʻcha')} · ${this.plan().blocks.length} ${tr('kvartal')}${n ? ` · ${n} ${tr('uch yoʻllarga ulandi')}` : ''}`);
    };
    // tanlov ustiga borilganda uning koʻchalari sahnada, oʻz joyida koʻrinadi
    const soya = (sts: () => GridStreet[]) => ({ onpointerenter: (e: PointerEvent) => { if (e.pointerType !== 'touch') this.torSoya(sts()); }, onpointerleave: () => this.torSoya(null) });
    const num = (lbl: string, key: 'w' | 'h', min: number, max: number) => { const inp = h('input', { type: 'number', class: 'input', min, max, step: 1, value: g[key], 'aria-label': lbl }) as HTMLInputElement; inp.onchange = () => { const v = Number(inp.value); if (v >= min && v <= max) { g[key] = v; this.gridPreset = ''; this.renderPanel(); } }; return h('div', { class: 'field grow' }, h('label', {}, lbl), h('span', { class: 'unit' }, inp, h('span', {}, 'm'))); };
    const mainSel = dropdown({ id: 'gridMain', 'aria-label': tr('Asosiy koʻchalar'), onchange: v => { g.mainEvery = Number(v); this.renderPanel(); } }, [[0, 'Hammasi ikkilamchi'], [2, 'Har 2-chisi asosiy'], [3, 'Har 3-chisi asosiy'], [4, 'Har 4-chisi asosiy']].map(([v, t]) => ({ value: String(v), label: tr(t as string), selected: g.mainEvery === v })));
    // 22.12: toʻr koʻchalari profili ham oʻsha bitta narvondan tanlanadi (avval uchta alohida roʻyxat edi)
    const profRow = (kim: 'main' | 'minor' | 'perim', lbl: string) => profilQator(profileById(kim === 'perim' ? this.gridPerimProf : g.profiles[kim]), { id: kim === 'perim' ? 'gridPerimProf' : `gridProf-${kim}`, yorliq: lbl, tasma: true, onclick: () => this.profOch(kim) });
    box.append(
      h('div', { class: 'glabel' }, h('span', {}, tr('Blok moduli'))),
      h('div', { class: 'tiles c4', role: 'listbox', 'aria-label': tr('Blok modullari') }, ...GRID_PRESETS.map(p => h('button', { class: 'tile', 'data-gpre': p.id, 'aria-pressed': this.gridPreset === p.id, title: `${p.note} · ${p.src}`, onclick: () => { this.gridPreset = p.id; g.w = p.w; g.h = p.h; this.torSoya(null); this.renderPanel(); }, ...soya(() => gridStreets(site, { ...gB, w: p.w, h: p.h })) },
        h('span', { class: 'th', html: this.gridThumb(site, { ...g, w: p.w, h: p.h, angle: autoAngle(site) }, 64, 44) }), h('span', {}, p.name), h('span', { class: 'sub' }, `${p.w} × ${p.h}`)))),
      h('div', { class: 'row', style: 'align-items:flex-end' }, num(tr('Eni'), 'w', 40, 600), h('button', { class: 'btn icon-btn', title: tr('Eni ↔ boʻyi'), 'aria-label': tr('Almashtirish'), onclick: () => { const t = g.w; g.w = g.h; g.h = t; this.renderPanel(); } }, svgIcon('<path d="M7 7h11l-3-3M17 17H6l3 3"/>')), num(tr('Boʻyi'), 'h', 40, 600)),
      h('div', { class: 'glabel' }, h('span', {}, tr('Joylashuv'))),
      h('div', { class: 'tiles c4', role: 'listbox', 'aria-label': tr('Variantlar') }, ...vars.map((v, i) => h('button', { class: 'tile', 'data-gvar': i, 'aria-pressed': this.gridVar === i, onclick: () => { this.gridVar = i; this.torSoya(null); this.renderPanel(); }, ...soya(() => gridStreetsAround(site, keepC, v.g, avoidG)) },
        h('span', { class: 'th', html: this.gridThumb(site, v.g, 64, 44) }), h('span', {}, tr(v.name)), h('span', { class: 'sub' }, `${gridStreetsAround(site, keepC, v.g, avoidG).length} ${tr('koʻcha')}`)))),
      stubAll.length ? h('div', { class: 'group', id: 'gridFitBox' }, h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Mavjud yoʻllar davomiga moslash'), h('span', { class: 'sub' }, tf('${n} ta mavjud yoʻl chegarada toʻxtagan — toʻr ularning davomidan boshlanadi', { n: stubAll.length }))),
        sw({ id: 'gridFit', label: tr('Mavjud yoʻllar davomiga moslash'), on: this.gridFit, onchange: v => { this.gridFit = v; this.renderPanel(); } }))) : '',
      this.compassBox(site, g),
      h('div', { class: 'row' },
        h('button', { class: 'btn btn-primary btn-lg grow', id: 'gridApply', onclick: apply }, tr(has ? 'Qayta qoʻllash' : 'Toʻrni qoʻllash')),
        has ? h('button', { class: 'btn btn-lg icon-btn', id: 'gridClear', title: tr('Toʻrni olib tashlash'), 'aria-label': tr('Toʻrni olib tashlash'), onclick: () => this.run(() => this.store.dispatch({ type: 'setGridStreets', streets: [] })) }, svgIcon(IC.trash)) : ''),
      h('span', { class: 't-small' }, tr('Avvalgi toʻr almashtiriladi, qoʻlda chizilganlar qoladi. Uchlari 40 m ichidagi yoʻllarga ulanadi.')),
      // 04.11 «Uchastka ichidagi mavjud yoʻllarni olib tashlash» tugmasi 11.12 dan «Mavjud koʻchalar» kartasida — «Hammasini oʻchirish» (#siteRoadsDel)
      // 04.11 (egasi: interfeysni soddalashtirish, A): ekranda — blok moduli, oʻlcham, joylashuv, insolyatsiya kompasi (30.10, egasi) va «Toʻrni qoʻllash»;
      // profillar va perimetr — «Qoʻshimcha» ichida (hech biri olib tashlanmagan, id lar saqlangan). 22.12: burilish — kompasning oʻzida
      h('details', { class: 'gen-more', id: 'gridMore' }, h('summary', {}, h('span', { style: 'white-space:nowrap' }, tr('Qoʻshimcha')),
        h('span', { class: 't-small', style: 'margin-left:8px' }, `${fmt(profileWidth(profileById(g.profiles.main)), 0)} / ${fmt(profileWidth(profileById(g.profiles.minor)), 0)} m${this.gridPerim ? ` · ${tr('perimetr')}` : ''}`)),
        h('div', { class: 'group' }, h('div', { class: 'li', style: 'flex-wrap:wrap' }, h('span', { class: 't-small', style: 'flex-basis:100%' }, tr('Asosiy koʻchalar')), mainSel), g.mainEvery ? profRow('main', tr('Asosiy')) : '', profRow('minor', tr('Ikkilamchi'))),
        h('div', { class: 'group' }, h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Perimetr boʻylab koʻcha'), h('span', { class: 'sub' }, tr('Uchastka chegarasi boʻylab — qizil chiziq chegarada, toʻr koʻchalari unga ulanadi'))),
          sw({ id: 'gridPerim', label: tr('Perimetr boʻylab koʻcha'), on: this.gridPerim, onchange: v => { this.gridPerim = v; this.renderPanel(); } })),
          this.gridPerim ? profRow('perim', tr('Perimetr koʻchasi')) : ''),
        // 11.12: «Mavjud koʻchalarni saqlash» kaliti olib tashlandi — toʻr kartadagi tanlovga amal qiladi (oʻchirilganlar olinmaydi, qolganlari olinadi)
        ''));
    body.append(box);
  }


  /** 04.12 (sinov 20-band): uchastka chegarasida tugaydigan, lekin 40 m ichida hech qanday yoʻlga (loyiha yoki atrof) ulanmagan koʻcha uchlari.
   *  deadEnds() chegaradagi uchlarni «tashqi tarmoqqa chiqadi» deb hisoblamaydi — bu yerda tekshiriladi */
  private looseEnds(doc: Project): XY[] {
    const fr = frame(doc.origin), site = doc.site?.rings[0].map(fr.toLocal); if (!site || !doc.streets.length) return [];
    const sd = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]); };
    const near = (p: XY, L: XY[], r: number) => L.some((q, k) => k + 1 < L.length && sd(p, q, L[k + 1]) <= r);
    const ax = doc.streets.map(x => x.axis.map(fr.toLocal)), adopted = new Set([...doc.streets.map(x => x.osm), ...(doc.removedRoads ?? [])]);
    const roads = doc.context.loaded && this.ctxMgr.current ? this.ctxRoads().filter(r => !adopted.has(r.id) && !/^(footway|path|cycleway|steps|track|bridleway|corridor|pedestrian)$/.test(r.cls)).map(r => r.pts.map(fr.toLocal)) : [];
    const out: XY[] = [];
    ax.forEach((A, i) => { if (A.length < 2) return; for (const p of [A[0], A[A.length - 1]]) {
      if (ax.some((B, j) => j !== i && near(p, B, 2))) continue;                                  // loyiha koʻchasiga tutash
      if (!site.some((a, k) => sd(p, a, site[(k + 1) % site.length]) < 5) && !(() => { let c = false; for (let a = 0, b = site.length - 1; a < site.length; b = a++) if ((site[a][1] > p[1]) !== (site[b][1] > p[1]) && p[0] < (site[b][0] - site[a][0]) * (p[1] - site[a][1]) / (site[b][1] - site[a][1] || 1e-12) + site[a][0]) c = !c; return !c; })()) continue;   // ichkarida — berk uch (deadEnds)
      if (roads.some(R => near(p, R, 40))) continue;                                              // atrof yoʻli 40 m ichida
      out.push(p);
    } });
    return out;
  }
  /** Koʻcha uchlarini davom ettirib, ≤ 40 m dagi eng yaqin yoʻl oʻqiga (OSM yoki loyiha koʻchasi) ulash natijasi (hujjat oʻzgarmaydi):
   *  qaysi koʻchaning oʻqi qanday uzayadi, uch — har uch va ulanadigan nuqtasi. qaysi — faqat shu uchlar */
  private streetEndPatches(doc: Project, qaysi?: (sid: string, end: 'a' | 'b') => boolean): { n: number; patches: { id: string; patch: { axis: LngLat[] } }[]; uch: { sid: string; end: 'a' | 'b'; p: XY; q: XY }[] } {
    const fr = frame(doc.origin), b = this.ctxMgr.current, adopted = new Set([...doc.streets.map(x => x.osm), ...(doc.removedRoads ?? [])]);
    const targets: { id: string; a: XY[] }[] = doc.streets.map(st => ({ id: st.id, a: st.axis.map(fr.toLocal) }));
    if (b && doc.context.loaded) for (const r of this.ctxRoads()) if (!adopted.has(r.id) && !/^(footway|path|cycleway|steps|track|bridleway|corridor|pedestrian)$/.test(r.cls)) targets.push({ id: `osm${r.id}`, a: r.pts.map(fr.toLocal) });
    /** E nuqtadan D yoʻnalishda nur — eng yaqin kesishish (t ≤ 40 m) */
    const onAxis = (E: XY, self: string): boolean => targets.some(t => t.id !== self && t.a.some((u, i) => { if (!i) return false; const v = t.a[i - 1], dx = v[0] - u[0], dy = v[1] - u[1], L2 = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((E[0] - u[0]) * dx + (E[1] - u[1]) * dy) / L2)); return Math.hypot(u[0] + k * dx - E[0], u[1] + k * dy - E[1]) < 1; }));
    const ray = (E: XY, D: XY, self: string): XY | null => {
      if (onAxis(E, self)) return null;   // allaqachon ulangan
      let bt = 40, hit: XY | null = null;
      for (const t of targets) { if (t.id === self) continue; for (let i = 1; i < t.a.length; i++) {
        const u = t.a[i - 1], v = t.a[i], sx = v[0] - u[0], sy = v[1] - u[1], den = D[0] * sy - D[1] * sx; if (Math.abs(den) < 1e-9) continue;
        const wx = u[0] - E[0], wy = u[1] - E[1], tt = (wx * sy - wy * sx) / den, ss = (wx * D[1] - wy * D[0]) / den;
        if (tt > 0.3 && tt < bt && ss >= -0.02 && ss <= 1.02) { bt = tt; hit = [E[0] + D[0] * tt, E[1] + D[1] * tt]; }
      } }
      return hit;
    };
    let n = 0; const patches: { id: string; patch: { axis: LngLat[] } }[] = [], uch: { sid: string; end: 'a' | 'b'; p: XY; q: XY }[] = [];
    /* hammasi bitta buyruqda: har koʻcha uchun alohida dispatch sahna, panel va hisobni N marta qayta qurardi (katta uchastkada qotish) */
    { for (const st of doc.streets) {
      const a = st.axis.map(fr.toLocal); if (a.length < 2 || (a.length > 3 && Math.hypot(a[0][0] - a[a.length - 1][0], a[0][1] - a[a.length - 1][1]) < 0.5)) continue;   // yopiq halqa (perimetr) uzaytirilmaydi
      const dir = (p: XY, q: XY): XY => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; };
      const h1 = qaysi && !qaysi(st.id, 'b') ? null : ray(a[a.length - 1], dir(a[a.length - 2], a[a.length - 1]), st.id), h0 = qaysi && !qaysi(st.id, 'a') ? null : ray(a[0], dir(a[1], a[0]), st.id);
      if (!h0 && !h1) continue; if (h0) uch.push({ sid: st.id, end: 'a', p: a[0], q: h0 }); if (h1) uch.push({ sid: st.id, end: 'b', p: a[a.length - 1], q: h1 });
      const na = [...(h0 ? [h0] : []), ...a, ...(h1 ? [h1] : [])]; n += (h0 ? 1 : 0) + (h1 ? 1 : 0);
      patches.push({ id: st.id, patch: { axis: na.map(fr.toGeo) } });
    } }
    return { n, patches, uch };
  }

  /* ===== 2-qadam: Uchastka (MR-Q1) ===== */
  /** 1-qadam, 3-blok: uchastkaga tutash yoʻllar (OSM, ≤ 30 m) — toifa, bir tomonlama; batafsil ulanish nuqtalari — 2-qadam «Koʻchalar» */
  private accessMemo: { k: unknown[]; v: Access[] } | null = null;
  /* ===== 1-qadam, 4-boʻlim: Mavjud holat va cheklovlar (02.11, cheklovlar 2-bosqichi) ===== */
  /** chizilayotgan cheklov turi (chizish asbobi faol boʻlsa) */
  private limDraw: LimitKind | null = null;
  /** 4-bosqich: OSM dan aniqlash holati; tried — avtomatik urinish qilingan uchastkalar (bir marta) */
  private limOsm: { busy: boolean; msg: string; tried: Set<string> } = { busy: false, msg: '', tried: new Set() };
  private async detectLimits(auto: boolean): Promise<void> {
    const doc = this.store.doc, site = doc.site?.rings[0]; if (!site || this.limOsm.busy) return;
    this.limOsm.tried.add(JSON.stringify(site)); this.limOsm.busy = true; this.limOsm.msg = ''; this.renderPanel();
    try {
      const j = await overpass(limitsQuery(site), fetch.bind(globalThis), () => {}) as never;
      const cur = this.store.doc, add = newOnes(parseLimitsOsm(j, site), cur.limits ?? [], cur.origin);
      if (add.length) this.run(() => { for (const l of add) this.store.dispatch({ type: 'addLimit', limit: l }); });
      const cnt = new Map<string, number>(); for (const l of add) cnt.set(this.limName(l.kind), (cnt.get(this.limName(l.kind)) ?? 0) + 1);
      this.limOsm.msg = add.length ? tf('OSM: ${n} ta obyekt qoʻshildi — ${list}. Holatini tekshiring.', { n: add.length, list: [...cnt].map(([k, v]) => `${k} ${v}`).join(', ') })
        : tr(auto ? 'OSM da uchastka atrofida cheklov obyektlari topilmadi — boʻlsa, qoʻlda chizing.' : 'OSM da yangi cheklov obyekti topilmadi — qoʻlda chizing.');
    } catch (e) {
      // 04.11 (Murad sinovi, 8-band): Overpass javob bermasa — xarita qatlamidan (atrof konteksti) zaxira aniqlash
      const ctx = this.ctxMgr.current?.osm, cur = this.store.doc, fb = ctx ? limitsFromContext(ctx, site) : null, add = fb ? newOnes(fb.limits, cur.limits ?? [], cur.origin) : [];
      if (add.length) this.run(() => { for (const l of add) this.store.dispatch({ type: 'addLimit', limit: l }); });
      const why = (e as Error).message.slice(0, 80), big = fb?.bigUnknown ? ' ' + tf('Turi nomaʼlum ${n} ta katta bino (≥ 3000 m²) bor — sanoat boʻlsa, qoʻlda chizing.', { n: fb.bigUnknown }) : '';
      this.limOsm.msg = add.length ? tf('OSM javob bermadi (${e}). Xarita qatlamidan ${n} ta obyekt qoʻshildi — holatini tekshiring.', { e: why, n: add.length }) + big
        : tf('OSM maʼlumoti yuklanmadi (${e}) — qoʻlda chizing yoki keyinroq qayta urining.', { e: why }) + big;
    }
    finally { this.limOsm.busy = false; this.renderPanel(); }
  }
  private selLimit: string | null = null;
  /** 07.11 (c70): SMZ obyekti — qator tanlanmagan cheklov uchun ochilgan guruh */
  private objGroup = new Map<string, ObjGroup>();
  private static LIM_KINDS: [LimitKind, string][] = [['qabriston', 'Qabriston'], ['issiqxona', 'Issiqxona'], ['ombor', 'Ombor'], ['temiryol', 'Temir yoʻl'], ['elu', 'ELU'], ['meros', 'Madaniy meros'], ['suv', 'Suv obyekti'], ['sanoat', 'Sanoat korxonasi'], ['obyekt', 'SMZ obyekti'], ['boshqa', 'Boshqa']];
  private limName(k: LimitKind): string { return tr(Editor.LIM_KINDS.find(x => x[0] === k)?.[1] ?? 'Boshqa'); }
  private pickLimit(id: string | null): void { this.selLimit = id; this.scene.selectLimit(id); this.renderPanel(); }
  private startLimit(kind: LimitKind): void {
    const add = (l: Omit<Limit, 'id' | 'src' | 'status'>) => { const id = uid('lim_'); this.run(() => this.store.dispatch({ type: 'addLimit', limit: { id, src: 'qolda', status: 'saqlanadi', ...l } })); this.setTool(null); this.pickLimit(id); };
    const t = kind === 'elu'
      ? new LineTool(this.scene, r => { const f = frame(this.store.doc.origin); add({ kind, axis: r.map(f.toGeo), kv: 10, elu: 'mavjud' }); }, toast, p => p, 'ELU oʻqi: tayanchlar boʻylab nuqtalarni bosing · 2× bosish yoki Enter — tugatish · Esc — bekor')
      : new PolygonTool(this.scene, r => { const f = frame(this.store.doc.origin); add({ kind, rings: [r.map(f.toGeo)], ...(kind === 'suv' ? { suv: { t: 'kol' as SuvType } } : {}) }); }, toast, 20);
    this.setTool(t); this.limDraw = kind; this.renderPanel();
  }
  /** 11.11: 1-qadam yigʻiladigan boʻlimlar — sukut yoqiq; «mr-acc»=0 (testlar umumiy sozlamasi) — eski koʻrinish */
  private accOn(): boolean { try { return localStorage.getItem('mr-acc') !== '0'; } catch { return true; } }
  /** foydalanuvchi ochgan boʻlim (null — avtomatik: birinchi bajarilmagan) */
  private uchOpen: number | null = null;
  /** 1-qadam: 5 boʻlim — sarlavha (raqam yoki ✓, nom, xulosa) va tana; yigʻiq tanalar ham quriladi (ichki ishlar — atrofdan cheklovlarni aniqlash va b. — avvalgidek ishlaydi), faqat yashiriladi */
  private uchAccordion(body: HTMLElement): void {
    const doc = this.store.doc, site = !!doc.site, loaded = !!doc.context.loaded, b = this.ctxMgr.current;
    const place = placeOf(doc.origin[0], doc.origin[1]), cn = placeLabel(place, getLang()).split(' · ')[0] || '';
    const ctxSum = loaded && b ? `${cn ? cn + ' · ' : ''}${fmt(b.osm.buildings.length)} ${tr('bino')}` : tr('atrof yuklanmagan');
    const lims = doc.limits ?? [], bal = this.last?.d.balance;
    const S: { n: number; id: string; t: string; done: boolean; lock: boolean; sum: string | (() => string); fill: (box: HTMLElement) => void }[] = [
      { n: 1, id: 'secJoy', t: 'Joy', done: loaded, lock: false, sum: ctxSum, fill: x => this.hududPanel(x) },
      { n: 2, id: 'secSite', t: 'Chegara', done: site, lock: false, sum: site ? `${fmt(this.last?.d.siteHa ?? 0, 2)} ga` : tr('chizilmagan'), fill: x => this.uchastkaPanel(x) },
      { n: 3, id: 'secAccess', t: 'Kirish va yoʻllar', done: site && loaded, lock: !site, sum: () => site && loaded && this.accessMemo ? tf('${n} yoʻl tutash', { n: this.accessMemo.v.length }) : '', fill: x => x.append(this.accessBlock()) },
      { n: 4, id: 'secNorms', t: 'Meʼyorlar toʻplami', done: site, lock: !site, sum: tr(this.normSet() === 'UZ' ? 'Oʻzbekiston · ShNQ' : this.normSet() === 'UA' ? 'Ukraina · DBN' : 'Xalqaro andoza') + (siteCondCount(this.store.doc.settings.siteCond) ? ` · ${tf('${n} ta shart', { n: siteCondCount(this.store.doc.settings.siteCond) })}` : ''), fill: x => x.append(this.normsBlock()) },
      { n: 5, id: 'secLimits', t: 'Mavjud holat va cheklovlar', done: site && doc.limits !== undefined, lock: !site, sum: site && doc.limits !== undefined ? `${tf('${n} cheklov', { n: lims.length })}${bal ? ' · ' + tf('yaroqli ${a} ga', { a: fmt(bal.usableHa, 2) }) : ''}` : '', fill: x => x.append(this.limitsBlock()) },
    ];
    const auto = !loaded && !site ? 1 : !site ? 2 : (S.find(x => !x.done)?.n ?? 4);
    const cur = this.uchOpen != null && !S[this.uchOpen - 1]?.lock ? this.uchOpen : auto;
    const CHK = '<path d="M5 12l5 5 9-10"/>', CHV = '<path d="M9 6l6 6-6 6"/>';
    body.append(h('div', { class: 'acc-list', id: 'uchAcc' }, ...S.map(x => {
      const open = x.n === cur, bd = h('div', { class: 'acc-b', id: `${x.id}Body`, hidden: !open });
      if (!x.lock) x.fill(bd);
      const sum = typeof x.sum === 'function' ? x.sum() : x.sum;
      return h('div', { class: `acc${open ? ' open' : ''}${x.lock ? ' lock' : ''}`, 'data-sec': x.n },
        h('button', { class: 'acc-h', type: 'button', id: x.id, 'aria-expanded': open, 'aria-controls': `${x.id}Body`, disabled: x.lock, title: x.lock ? tr('Avval uchastkani chizing') : null,
          onclick: () => { this.uchOpen = open ? 0 : x.n; this.renderPanel(); } },
          h('b', { class: x.done && !open ? 'done' : open ? 'cur' : '' }, ...(x.done && !open ? [svgIcon(CHK)] : [String(x.n)])),
          h('span', { class: 'acc-t' }, tr(x.t)),
          h('span', { class: 'acc-s' }, x.lock ? tr('Avval uchastkani chizing') : sum.replace(/ · /g, ' ·\u00a0')),   /* 22.12: joy yetmasa boʻlak butunligicha tushib qoladi, soʻz oʻrtasidan kesilmaydi */
          h('span', { class: `acc-c${open ? ' up' : ''}`, 'aria-hidden': 'true' }, svgIcon(CHV))),
        bd);
    })));
  }
  /** 11.11 (meʼyorlar toʻplami, 2-bosqich; kanvas «Me'yorlar to'plami — interfeys maketi», 1-doska): joy boʻyicha aniqlangan toʻplam,
   *  qoʻlda almashtirish (taqqoslash uchun), majburiy / tavsiya / oʻchiq qoidalar soni va meʼyorlar roʻyxatiga havola */
  private normsBlock(): HTMLElement {
    const doc = this.store.doc, place = placeOf(doc.origin[0], doc.origin[1]), auto = place.norms, cur = this.normSet();
    const cn = placeLabel(place, getLang()).split(' · ')[0] || '—';
    const pick = (v: NormSet) => this.run(() => { this.store.dispatch({ type: 'setSettings', patch: { normSet: v === auto ? undefined : v, normV: 1 } }); this.syncSeismic(); });
    const opt = (v: NormSet, t: string, sub: string) => h('button', { type: 'button', role: 'radio', 'data-norms': v, 'aria-checked': v === cur, 'aria-pressed': v === cur, onclick: () => pick(v) },
      h('span', {}, tr(t), v !== auto ? h('span', { class: 't-small' }, ` · ${tr('taqqoslash uchun')}`) : ''), h('small', {}, tr(sub)));
    const cnt = { majburiy: 0, tavsiya: 0, ochiq: 0 } as Record<string, number>;
    // 17.12.2026 (PROTOTIP): UA — faqat DBN qoidalari sanaladi (Oʻzbekiston qoidalari bu toʻplamda yoʻq); «tekshirilmagan» — alohida plitka
    if (cur === 'UA') { cnt.tekshirilmagan = 0; cnt.ochiq = RULES.length; for (const r of UA_RULES) { const l = levelOf(r.id, 'UA'); if (l) cnt[l === 'andoza' ? 'tavsiya' : l]++; } }
    else for (const r of RULES) { const l = levelOf(r.id, cur); if (l) cnt[l === 'andoza' ? 'tavsiya' : l]++; }
    const ord: NormSet[] = auto === 'UZ' ? ['UZ', 'intl', 'UA'] : auto === 'UA' ? ['UA', 'intl', 'UZ'] : ['intl', 'UZ', 'UA'];
    const T: Record<NormSet, [string, string]> = { UZ: ['Oʻzbekiston · ShNQ', 'Barcha meʼyorlar majburiy: ShNQ, QMQ, SanQvaN, VM qarorlari.'], intl: ['Xalqaro andoza', 'Yongʻin va xavfsizlik — tavsiya; Oʻzbekiston mintaqaviy meʼyorlari oʻchiq; binolar orasi — ADG 3F-1.'],
      UA: ['Ukraina · DBN', 'ДБН Б.2.2-12:2019: majburiy, tavsiya va tekshirilmagan qoidalar; Oʻzbekiston meʼyorlari koʻrsatilmaydi. Prototip.'] };
    return h('div', { class: 'col', id: 'normBox' },
      h('span', { class: 't-small', id: 'normPlace' }, tf('Joy boʻyicha aniqlandi: ${c}', { c: cn })),
      h('span', { class: `norm-badge nb-${cur.toLowerCase()}`, id: 'normBadge', 'data-set': cur, style: `align-self:flex-start;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:600;color:#fff;background:${cur === 'UZ' ? '#1d6b47' : cur === 'UA' ? '#1f4f9c' : '#6b6b66'}` }, tr(cur === 'UZ' ? 'Oʻzbekiston · ShNQ' : cur === 'UA' ? 'Ukraina · DBN' : 'Xalqaro andoza')),
      ...(uaOffer(doc) ? [h('div', { class: 'note warn', id: 'uaOffer', style: 'display:flex;flex-direction:column;align-items:flex-start;gap:8px' }, h('span', {}, tr('Bu loyiha DBN toʻplami chiqishidan oldin saqlangan — avvalgidek xalqaro andozada qoldi.')), h('button', { type: 'button', class: 'btn btn-sm', id: 'uaOfferGo', onclick: () => pick('UA') }, tr('DBN ga oʻtish')))] : []),
      h('div', { class: 'optl', role: 'radiogroup', 'aria-label': tr('Meʼyorlar toʻplami') }, ...ord.map(v => opt(v, ...T[v]))),
      ...(auto === 'intl' ? [h('span', { class: 't-small', id: 'normLocal' }, tf('Mahalliy toʻplam: ${c} uchun hali ulanmagan.', { c: cn }))] : []),
      h('div', { class: 'rtiles', id: 'normCnt', style: `grid-template-columns:repeat(${cur === 'UA' ? 4 : 3},minmax(0,1fr))` },
        ...((cur === 'UA' ? [['majburiy', cnt.majburiy], ['tavsiya', cnt.tavsiya], ['tekshirilmagan', cnt.tekshirilmagan], ['oʻchiq', cnt.ochiq]] : [['majburiy', cnt.majburiy], ['tavsiya', cnt.tavsiya], ['oʻchiq', cnt.ochiq]]) as [string, number][]).map(([k, v]) => h('div', {}, h('b', {}, String(v)), h('small', {}, tr(k))))),
      // 05.12 (sinov 19): plitkalar — asosiy qoidalar; reyestrda loyiha shartlari, seksiya rejalari, xizmatlar, vertikal reja ham bor («52 · 2» va «Hammasi · 58»)
      ...(() => { let tot = 0; try { tot = this.last ? this.allRules(true).length : 0; } catch { tot = 0; }   // atrof maʼlumoti toʻliq boʻlmasa — panel yiqilmasin
        const base = cnt.majburiy + cnt.tavsiya + cnt.ochiq + (cnt.tekshirilmagan ?? 0); return tot > base ? [h('span', { class: 't-small', id: 'normExtra' }, tf('Reyestrda jami ${n}: yana ${x} ta loyiha tekshiruvi (shartlar, seksiya rejalari, xizmatlar, vertikal reja)', { n: tot, x: tot - base }))] : []; })(),
      ...(cur === 'UZ' ? [h('div', { class: 'li concept-row', id: 'conceptRow' }, h('span', { class: 'col', style: 'flex:1;gap:2px' }, h('b', {}, tr('Konsepsiya rejimi (erkin)')), h('span', { class: 't-small' }, tr('Eskiz bosqichi uchun: generator meʼyor bilan cheklamaydi, tekshiruv «koʻrib chiqish» boʻladi.'))),
          sw({ id: 'conceptOn', label: tr('Konsepsiya rejimi (erkin)'), on: doc.settings.concept === true, onchange: v => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { concept: v || undefined } })) })),
        ...(doc.settings.concept ? [h('div', { class: 'note warn', id: 'conceptNote' }, tr('Albom varaqlariga avtomatik yoziladi: «ShNQ tekshiruvidan oʻtmagan — konsepsiya». Hokimiyatga topshirish uchun rejimni oʻchiring.'))] : [])] : []),
      ...(doc.settings.normSet ? [h('div', { class: 'note', id: 'normNote' }, tr('Binolar yangi toʻplam boʻyicha qayta joylashadi: 5-qadamda «Variant taklif qil».'))] : []),
      this.siteCondEntry(),
      h('button', { class: 'btn btn-block', id: 'normReg', onclick: () => { this.el.drawer.dataset.kind = 'reg'; this.el.drawer.hidden = false; this.renderKpi(); } }, tr('Meʼyorlar roʻyxatini ochish')));
  }
  /* ---------- 12.11: «Uchastka shartlari» (meʼyorlar toʻplami, 3-bosqich, 1-band; kanvas «Me'yorlar to'plami — interfeys maketi», 2-doska) ---------- */
  private scOpen = false;
  private scDraft: SiteCond | null = null;
  private static SC_KEY = 'mr-sitecond-sets';
  private scSaved(): { name: string; c: SiteCond }[] {
    try { const a = JSON.parse(localStorage.getItem(Editor.SC_KEY) ?? '[]'); return Array.isArray(a) ? a.flatMap(x => { const c = cleanSiteCond(x?.c); return c && typeof x?.name === 'string' ? [{ name: x.name.slice(0, 60), c }] : []; }).slice(0, 12) : []; } catch { return []; }
  }
  /** 4-boʻlimdagi kirish: kiritilgan shartlar soni va «Uchastka shartlari» tugmasi; ochilganda — forma */
  private siteCondEntry(): HTMLElement {
    const c = this.store.doc.settings.siteCond, n = siteCondCount(c);
    if (this.scOpen) return this.siteCondForm();
    return h('div', { class: 'group flat sc-entry', id: 'scEntry' },
      h('button', { type: 'button', class: 'row', id: 'scOpen', onclick: () => { this.scOpen = true; this.scDraft = { ...(c ?? {}) }; this.renderPanel(); } },
        h('span', { class: 'col', style: 'flex:1;gap:2px;text-align:left' }, h('b', {}, tr('Uchastka shartlari')),
          h('span', { class: 't-small' }, n ? tf('${n} ta shart kiritilgan — majburiy tekshiruv', { n }) : tr('Zonalash yoki brifdagi raqamlar: UMN, balandlik, chekinishlar, parkovka'))),
        n ? h('span', { class: 'chip ok', id: 'scCnt' }, String(n)) : '', svgIcon(IC.next)));
  }
  private siteCondForm(): HTMLElement {
    const D = this.scDraft ?? (this.scDraft = { ...(this.store.doc.settings.siteCond ?? {}) });
    const set = this.normSet(), andoza = set === 'UZ' ? 'boʻsh — ShNQ' : set === 'UA' ? 'boʻsh — DBN' : 'boʻsh — ADG 3F-1';
    const num = (f: typeof SITE_COND_FIELDS[number]) => {
      const inp = h('input', { class: 'input sc-num', type: 'text', inputmode: 'decimal', id: `sc_${f.k}`, placeholder: '—', 'aria-label': tr(f.t), value: D[f.k] !== undefined ? String(D[f.k]).replace('.', ',') : '' }) as HTMLInputElement;
      inp.oninput = () => { const t = inp.value.trim().replace(',', '.'); if (!t) { delete D[f.k]; inp.removeAttribute('aria-invalid'); return; }
        const v = Number(t), ok = Number.isFinite(v) && v >= f.lim[0] && v <= f.lim[1]; if (ok) D[f.k] = v; else delete D[f.k]; inp.toggleAttribute('aria-invalid', !ok); };
      const sub = f.sub === 'boʻsh — toʻplam andozasi' ? andoza : f.sub;
      return h('label', { class: 'row', for: `sc_${f.k}` }, h('span', { class: 'col', style: 'flex:1;gap:1px' }, h('span', {}, tr(f.t)), sub ? h('span', { class: 't-small' }, tr(sub)) : ''), inp, h('span', { class: 'sc-u' }, f.u));
    };
    const grp = (g: string, t: string) => [h('div', { class: 'glabel' }, tr(t)), h('div', { class: 'group flat sc-grp' }, ...SITE_COND_FIELDS.filter(f => f.g === g).map(num))];
    const srcI = h('input', { class: 'input', type: 'text', id: 'scSrc', placeholder: tr('Zonalash hujjati, zona, modda'), value: D.src ?? '', 'aria-label': tr('Manba') }) as HTMLInputElement;
    srcI.oninput = () => { D.src = srcI.value; };
    const close = () => { this.scOpen = false; this.scDraft = null; this.renderPanel(); };
    const apply = () => { const c = cleanSiteCond(D); this.scOpen = false; this.scDraft = null; this.run(() => this.store.dispatch({ type: 'setSettings', patch: { siteCond: c } })); toast(c ? tr('Uchastka shartlari qoʻllandi — 5-qadamda «Variant taklif qil» bilan binolar shartga moslashadi') : tr('Uchastka shartlari tozalandi')); };
    const saved = this.scSaved();
    const save = () => { const c = cleanSiteCond(D); if (!c) { toast(tr('Avval kamida bitta shart kiriting')); return; }
      const name = (c.src || tf('Shartlar ${n}', { n: saved.length + 1 })).slice(0, 60), list = [{ name, c }, ...saved.filter(x => x.name !== name)].slice(0, 12);
      try { localStorage.setItem(Editor.SC_KEY, JSON.stringify(list)); } catch { /* saqlash imkoni yoʻq */ }
      toast(tf('«${n}» toʻplam sifatida saqlandi', { n: name })); this.renderPanel(); };
    return h('div', { class: 'col sc-form', id: 'scForm' },
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm sc-back', id: 'scBack', onclick: close }, svgIcon(IC.back), tr('Meʼyorlar toʻplami')),
      h('b', { class: 'sc-ttl' }, tr('Uchastka shartlari')),
      h('span', { class: 't-small' }, tr('Zonalash xaritasi yoki buyurtmachi brifidagi raqamlar. Kiritilgan qiymat — majburiy tekshiruv, boʻsh qolgani — andoza.')),
      ...(saved.length ? [h('div', { class: 'glabel' }, tr('Saqlangan toʻplamlar')), h('div', { class: 'sc-saved', id: 'scSaved' }, ...saved.map(x => h('button', { type: 'button', class: 'chip', title: x.name, onclick: () => { this.scDraft = { ...x.c }; this.renderPanel(); } }, x.name)))] : []),
      ...grp('hajm', 'Hajm'), ...grp('chek', 'Chekinishlar'), ...grp('orq', 'Oraliq va parkovka'),
      h('div', { class: 'glabel' }, tr('Manba')), h('span', { class: 't-small' }, tr('Hujjat va band — albom va hisobotga yoziladi')), srcI,
      h('div', { class: 'sc-foot' },
        h('button', { type: 'button', class: 'btn', id: 'scSave', onclick: save }, tr('Toʻplam sifatida saqlash')),
        h('button', { type: 'button', class: 'btn btn-primary', id: 'scApply', onclick: apply }, tr('Qoʻllash'))),
      siteCondCount(this.store.doc.settings.siteCond) ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm', id: 'scClear', onclick: () => { for (const k of Object.keys(D)) delete (D as Record<string, unknown>)[k]; apply(); } }, tr('Shartlarni tozalash')) : '');
  }
  private limitsBlock(): HTMLElement {
    const doc = this.store.doc, ls = doc.limits ?? [], box = h('div', { class: 'col', id: 'limBox' }), bal = this.last?.d.balance;
    if (ls.length && bal) box.append(h('div', { class: 'group flat', id: 'limBal', style: 'padding:10px 12px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px' },
      ...([['Uchastka', bal.siteHa, 'lbSite'], ['Qurib boʻlmaydi', bal.hardHa, 'lbHard'], ['SMZ', bal.szzHa, 'lbSzz'], ['Yaroqli', bal.usableHa, 'lbUse']] as const).map(([k, v, id]) => h('div', { class: 'kpi' }, h('b', { id }, `${fmt(v, 2)} ga`), h('span', {}, tr(k))))));
    // 4-bosqich: OSM dan aniqlash — atrof OSM dan yuklangan va cheklov hali yoʻq boʻlsa, bir marta oʻzi ishga tushadi
    if (doc.site && doc.context.loaded && doc.limits === undefined && !this.limOsm.tried.has(JSON.stringify(doc.site.rings[0]))) queueMicrotask(() => void this.detectLimits(true));
    box.append(h('button', { class: 'btn btn-block', id: 'limOsm', disabled: this.limOsm.busy, onclick: () => void this.detectLimits(false) }, ...icl('<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', tr(this.limOsm.busy ? 'OSM dan aniqlanmoqda…' : 'OSM dan aniqlash'))));
    if (this.limOsm.msg) box.append(h('div', { class: 'note', id: 'limOsmMsg' }, this.limOsm.msg));
    box.append(h('span', { class: 't-small' }, tr('Qabriston, issiqxona, ombor, temir yoʻl, ELU (kuchlanishi va tayanchlari bilan), suv obyektlari, bogʻ va ekin maydonlari — uchastka atrofida 500 m, sanoat korxonalari — 1000 m. Yoʻq boʻlsa — qoʻlda chizing.')));
    // 07.11 (c70): SMZ obyektlari — SanQvaN 0103-25 1-ilova / 4-ilova, ShNQ masofalari
    box.append(h('span', { class: 't-small', id: 'limOsmObj' }, tr('SMZ obyektlari ham aniqlanadi: yoqilgʻi quyish shoxobchalari (benzin, metan, propan), qozonxona, transformator podstansiyasi, GTP, avtovokzal, avtopark, avtoservis, avtoyuvish, bozor, oqova suv tozalash va nasos stansiyasi, chiqindi obyektlari, krematoriy, veterinariya, qushxona, stadion, oʻt oʻchirish deposi — SanQvaN 0103-25, 1-ilova va 4-ilova.')));
    // 04.11 (egasi: interfeysni soddalashtirish, A): qoʻlda chizish tugmalari (8 tur) — «Qoʻlda chizish» ichida; chizish davomida «Tugatish» koʻrinib turadi
    const limAdd = h('details', { class: 'gen-more', id: 'limAddMore' }, h('summary', {}, h('span', { style: 'white-space:nowrap' }, tf('Qoʻlda chizish · ${n}', { n: Editor.LIM_KINDS.length }))));
    if (this.limDraw && this.tool) box.append(h('button', { class: 'btn btn-primary btn-block', id: 'limStop', onclick: () => this.endTool() }, ...icl(IC.check, tf('Tugatish: ${k}', { k: this.limName(this.limDraw) }))),
      h('span', { class: 't-small' }, tr(this.limDraw === 'elu' ? 'Nuqtalarni bosing · 2× bosish yoki Enter — tugatish · Esc — bekor' : 'Bosing — nuqta qoʻying · Backspace — oxirgisini oʻchirish · Esc — bekor')));
    else box.append(limAdd), limAdd.append(h('div', { role: 'group', 'aria-label': tr('Cheklov turi'), style: 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px' },
      ...Editor.LIM_KINDS.map(([k, t]) => h('button', { class: 'btn btn-sm', 'data-limadd': k, title: tf('${t} chizish', { t: tr(t) }), style: 'justify-content:flex-start;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', onclick: () => this.startLimit(k) }, ...icl(IC.plus, tr(t))))));
    if (!ls.length) { box.append(h('span', { class: 't-small' }, tr('Uchastka ichidagi yoki yonidagi qabriston, issiqxona, ombor, temir yoʻl, ELU — turini tanlab, sahnada chizing. Sanitariya himoya zonasi (SMZ) va qurib boʻlmaydigan joy avtomatik hisoblanadi.'))); return box; }
    const ST: [Limit['status'], string][] = [['saqlanadi', 'Saqlanadi'], ['buziladi', 'Buziladi'], ['kochiriladi', 'Koʻchiriladi']];
    const EL: [NonNullable<Limit['elu']>, string][] = [['mavjud', 'Mavjud'], ['loyiha', 'Loyiha'], ['kabel', 'Kabelga'], ['demontaj', 'Demontaj']];
    const upd = (id: string, patch: Partial<Omit<Limit, 'id'>>) => this.run(() => this.store.dispatch({ type: 'updateLimit', id, patch }));
    const list = h('div', { class: 'group', id: 'limList' }), llItems: LLItem[] = [];
    ls.forEach((l, i) => {
      const aHa = limitAreaHa(l, doc.origin), z = withPN(this.normSet(), () => szzOf(l, aHa)), sel = l.id === this.selLimit, on = isActive(l);
      const sub = l.kind === 'suv' ? `${tr(SUV_NAMES[l.suv?.t ?? 'daryo'])} · ${l.rings?.length ? `${fmt(aHa, 2)} ga` : tr('oʻq')} · ${tr(ST.find(x => x[0] === l.status)?.[1] ?? '')}` : l.kind === 'elu' ? `${l.kv ?? '?'} kV · ${tr(EL.find(e => e[0] === (l.elu ?? 'mavjud'))?.[1] ?? 'Mavjud')}` : `${fmt(aHa, 2)} ga · ${tr(ST.find(x => x[0] === l.status)?.[1] ?? '')}`
      const sub2 = `${sub}${l.kind === 'elu' && l.poles?.length ? ` · ${tf('${n} tayanch', { n: l.poles.length })}` : ''}${l.src === 'osm' ? ' · OSM' : ''}`;
      const nameL = l.name ? tr(l.name) : l.kind === 'obyekt' && l.obj && OBJ_BY[l.obj] ? tr(OBJ_BY[l.obj].t) : this.limName(l.kind);
      const it: LLItem = { group: l.kind, groupLabel: this.limName(l.kind), text: `C-${i + 1} ${nameL} ${this.limName(l.kind)}`, nodes: [], sel };
      llItems.push(it);
      it.nodes.push(h('button', { class: 'li', 'data-lim': l.id, 'aria-pressed': sel, 'aria-expanded': sel, style: 'width:100%;text-align:left;background:none;border:0;font:inherit;color:inherit;cursor:pointer', onclick: () => this.pickLimit(sel ? null : l.id) },
        h('span', { class: 'k' }, `C-${i + 1} · ${l.name ? tr(l.name) : l.kind === 'obyekt' && l.obj && OBJ_BY[l.obj] ? tr(OBJ_BY[l.obj].t) : this.limName(l.kind)}`, h('span', { class: 'sub' }, sub2)),
        h('span', { class: 'v' }, on && l.kind === 'suv' ? `${fmt(z.m)} / ${fmt(withPN(this.normSet(), () => suvZones(l)).shore.m)} m` : on && z.m > 0 ? `${fmt(z.m)} m${z.cls ? ' · ' + z.cls : ''}` : '—')));
      if (!sel) return;
      const ed = h('div', { class: 'col', 'data-limedit': l.id, style: 'padding:8px 12px 12px;gap:8px' });
      if (l.kind === 'elu') {
        ed.append(h('div', { class: 'seg sm full', role: 'group', 'aria-label': tr('ELU holati') }, ...EL.map(([k, t]) => h('button', { 'aria-pressed': (l.elu ?? 'mavjud') === k, 'data-elu': k, onclick: () => upd(l.id, { elu: k }) }, tr(t)))));
        const kv = h('input', { type: 'number', class: 'input', min: 0.4, max: 1150, step: 'any', value: l.kv ?? 10, id: 'limKv', 'aria-label': tr('Kuchlanish, kV'), onchange: (e: Event) => { const v = +(e.target as HTMLInputElement).value; if (v > 0 && v <= 1150) upd(l.id, { kv: v }); } });
        ed.append(h('div', { class: 'field' }, h('label', {}, tr('Kuchlanish')), h('span', { class: 'unit' }, kv, h('span', {}, 'kV'))));
      } else ed.append(h('div', { class: 'seg sm full', role: 'group', 'aria-label': tr('Holati') }, ...ST.map(([k, t]) => h('button', { 'aria-pressed': l.status === k, 'data-lst': k, onclick: () => upd(l.id, { status: k }) }, tr(t)))));
      // 04.11 (Murad Buildings sinovi, 8-band); 06.11 (c61): sanoat korxonasi xavflilik sinfi — SanQvaN 0103-25, 7-band, 1-ilova (1–5-sinf)
      if (l.kind === 'sanoat') {
        ed.append(h('div', { class: 'seg sm full', role: 'group', 'aria-label': tr('Korxona sinfi'), id: 'limCls' }, ...([1, 2, 3, 4, 5] as const).map(k => h('button', { 'aria-pressed': l.cls === k, 'data-cls': k, title: `${['I', 'II', 'III', 'IV', 'V'][k - 1]} — ${[1000, 500, 300, 100, 50][k - 1]} m`, onclick: () => upd(l.id, { cls: k }) }, ['I', 'II', 'III', 'IV', 'V'][k - 1]))));
        if (!l.cls) ed.append(h('div', { class: 'note warn', 'data-clsnote': '' }, tr('Korxona sinfini kiriting (SanQvaN 0103-25, 1-ilova: obyektlarning sanitariya tasnifi, 1–5-sinf). Hozircha 4-sinf — 100 m deb olindi (taxmin).')));
      }
      // 07.11 (c70): SMZ obyekti — guruh va qator (SanQvaN 0103-25 1-ilova / 4-ilova; TP — ShNQ 2.07.01-23, 257; GTP — ShNQ 2.04.08-22, 240)
      if (l.kind === 'obyekt') {
        const cur = l.obj ? OBJ_BY[l.obj] : undefined, g = cur?.g ?? this.objGroup.get(l.id);
        ed.append(h('span', { class: 't-small' }, tr('Obyekt turi')), h('div', { role: 'group', 'aria-label': tr('Obyekt turi'), id: 'limObjG', style: 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px' },
          ...OBJ_GROUPS.map(([k, t]) => h('button', { class: 'btn btn-sm', 'aria-pressed': g === k, 'data-objg': k, title: tr(t), style: 'justify-content:flex-start;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap',
            onclick: () => { const rows = OBJ.filter(r => r.g === k); this.objGroup.set(l.id, k); if (rows.length === 1) upd(l.id, { obj: rows[0].key, objGuess: false }); else this.renderPanel(); } }, tr(t)))));
        if (g) ed.append(h('div', { class: 'col', role: 'group', 'aria-label': tr('Obyekt qatori'), id: 'limObjR', style: 'gap:4px' },
          ...OBJ.filter(r => r.g === g).map(r => { const z = objZone({ obj: r.key, objq: l.objq }); return h('button', { class: 'btn btn-sm', 'aria-pressed': l.obj === r.key, 'data-obj': r.key, title: r.ref, style: 'justify-content:space-between;min-width:0;text-align:left;white-space:normal;height:auto;padding:6px 10px',
            onclick: () => upd(l.id, { obj: r.key, objGuess: false }) }, h('span', {}, tr(r.t)), h('span', { class: 'mono', style: 'white-space:nowrap;margin-left:8px' }, `${z.m} m${z.cls ? ' · ' + z.cls : ''}`)); })));
        if (cur?.q) ed.append(h('span', { class: 't-small' }, tr('Quvvati (4-ilova)')), h('div', { class: 'seg sm full', role: 'group', 'aria-label': tr('Quvvati (4-ilova)'), id: 'limObjQ' },
          ...OQOVA_Q.map((t, i) => h('button', { 'aria-pressed': l.objq === i + 1, 'data-objq': i + 1, title: t, disabled: cur.q![i] == null, onclick: () => upd(l.id, { objq: (i + 1) as 1 | 2 | 3 | 4, objGuess: false }) }, ['≤ 200', '≤ 5 000', '≤ 50 000', '≤ 280 000'][i]))));
        if (!cur) ed.append(h('div', { class: 'note warn', 'data-objnote': '' }, tr('Obyekt turini tanlang (SanQvaN 0103-25, 1-ilova). Hozircha 4-sinf — 100 m deb olindi (taxmin).')));
        else if (l.objGuess) ed.append(h('div', { class: 'note warn', 'data-objguess': '' }, tr('OSM teglaridan aniqlandi: oʻlcham yoki quvvat nomaʼlum — eng ehtiyotkor qator olindi, natija «koʻrib chiqish». Toʻgʻri qatorni tanlang.')));
        // 11.11 (c75, egasi): AYoQSh — sukut 414 (4-sinf, 100 m); shart bajarilsa 491 / 492 (5-sinf, 50 m) qoʻlda tanlanadi
        if (g === 'yoqilgi' && (!cur || cur.key === 'yoqilgi_414')) ed.append(h('div', { class: 'note', 'data-objyoq': '' }, tr('Sukut — 414-qator (4-sinf, 100 m; OSM dan aniqlansa — koʻrib chiqish). Sharti bajarilsa 50 m qatorni tanlang: faqat suyuq yoqilgʻi, 3 dan koʻp boʻlmagan quyish joyi — 491-qator; metan (AGTKSh), kompressorlar bino yoki konteyner ichida, kuniga 500 dan koʻp boʻlmagan avtomobil — 492-qator (SanQvaN 0103-25, 1-ilova, 5-sinf).')));
        if (cur?.g === 'yoqilgi' || cur?.g === 'gaz') ed.append(h('span', { class: 't-small', 'data-objfire': '' }, tr('Yongʻinga qarshi masofalar (rezervuar va kolonkalardan binolargacha) — ShNQ 2.07.01-23, 643 va 663-bandlar SHNQ 2.09.20-08 ga havola qiladi; bu hujjat normalar toʻplamida yoʻq, ilova tekshirmaydi.')));
      }
      // 04.11 (Murad Buildings sinovi, 6-band): suv obyekti turi va toifasi — VM 981-son nizomi (kuchini yoʻqotgan, talqin)
      if (l.kind === 'suv') {
        const st = l.suv?.t ?? 'daryo', qs = SUV_Q[st];
        ed.append(h('div', { class: 'seg sm full', role: 'group', 'aria-label': tr('Suv obyekti turi'), id: 'limSuvT' }, ...(['daryo', 'kol', 'kanal', 'bezak'] as const).map(k => h('button', { 'aria-pressed': st === k, 'data-suvt': k, title: tr(SUV_NAMES[k]), onclick: () => upd(l.id, { suv: { t: k, ...(l.suv?.yopiq ? { yopiq: true as const } : {}), ...(l.suv?.en ? { en: l.suv.en } : {}) } }) }, tr(({ daryo: 'Daryo', kol: 'Koʻl', kanal: 'Kanal', bezak: 'Bezak' } as const)[k])))));
        // 06.11 (c63): bezak suvi — zona yoʻq; turini koʻl yoki boshqasiga qoʻlda oʻzgartirish mumkin
        if (st === 'bezak') ed.append(h('div', { class: 'note', 'data-suvbezak': '' }, tr('Bezak suvi (fontan, bezak hovuzi, basseyn) — suv obyekti emas: suvni muhofaza zonasi va qirgʻoq boʻyi mintaqasi qoʻllanmaydi (talqin). Tabiiy koʻl yoki suv ombori boʻlsa — «Koʻl» ni tanlang.')));
        if (st === 'daryo') ed.append(h('span', { class: 't-small' }, tr('Oʻrtacha koʻp yillik sarf, m³/s')));
        if (qs.length) ed.append(h('div', { class: 'seg sm full', role: 'group', 'aria-label': tr(st === 'daryo' ? 'Oʻrtacha koʻp yillik sarf, m³/s' : 'Toifasi'), id: 'limSuvQ' }, ...qs.map((t, i) => h('button', { 'aria-pressed': l.suv?.q === i + 1, 'data-suvq': i + 1, title: tr(t), onclick: () => upd(l.id, { suv: { ...l.suv, t: st, q: (i + 1) as 1 | 2 | 3 | 4 } }) }, st === 'daryo' ? SUV_QS.daryo[i] : tr(t)))));
        if (qs.length && !l.suv?.q) ed.append(h('div', { class: 'note warn', 'data-suvnote': '' }, tr(st === 'daryo' ? 'Daryo toifasini kiriting (oʻrtacha koʻp yillik sarf). Hozircha «oʻrta» deb olindi.' : 'Kanal turini kiriting. Hozircha ikkalasining qattiqrogʻi olindi: zona 50 m, qirgʻoq boʻyi 4,5 m.')));
        // 22.12 (egasi: «baʼzida kanal boʻladi, baʼzida yopiladi usti»): renderda suv koʻrinadimi; belgilanmagan — ochiq
        if (isActive(l) && st !== 'bezak') {
          const yop = !!l.suv?.yopiq, put = (yopiq: boolean, en = l.suv?.en) => upd(l.id, { suv: { t: st, ...(l.suv?.q ? { q: l.suv.q } : {}), ...(yopiq ? { yopiq: true as const } : {}), ...(en ? { en } : {}) } });
          ed.append(h('div', { class: 'field' }, h('label', {}, tr('Loyihada suv')),
            h('div', { class: 'seg sm full', role: 'group', 'aria-label': tr('Loyihada suv'), id: 'limSuvY' },
              h('button', { 'aria-pressed': !yop, 'data-suvy': 'ochiq', onclick: () => put(false) }, tr('Ochiq')),
              h('button', { 'aria-pressed': yop, 'data-suvy': 'yopiq', onclick: () => put(true) }, tr('Usti yopiq')))));
          if (!yop && !l.rings?.length) ed.append(h('div', { class: 'row' }, h('div', { class: 'field grow' }, h('label', {}, tr('Suv eni')), h('span', { class: 'unit' },
            h('input', { type: 'number', class: 'input', id: 'limSuvEn', min: 1, max: 500, step: 'any', value: l.suv?.en ?? '', placeholder: tf('${n} — taxmin', { n: suvEn({ suv: { t: st } }) }), 'aria-label': tr('Suv eni'),
              onchange: (e: Event) => { const v = +(e.target as HTMLInputElement).value; if (!v) upd(l.id, { suv: { t: st, ...(l.suv?.q ? { q: l.suv.q } : {}) } }); else if (v > 0 && v <= 500) put(false, v); } }), h('span', {}, 'm')))));
          ed.append(h('span', { class: 't-small', 'data-suvrender': '' }, tr(yop ? 'Renderda suv koʻrinmaydi, ustida loyihadagi yer. Himoya zonasi oʻzgarmaydi.' : 'Renderda ochiq suv boʻlib koʻrinadi, koʻchalar ostidan oʻtadi.')));
        }
        const zz = withPN(this.normSet(), () => suvZones(l)), qir = h('input', { type: 'number', class: 'input', min: 0, max: 500, step: 'any', value: l.qir ?? '', placeholder: String(withPN(this.normSet(), () => suvZones({ ...l, qir: undefined })).shore.m), id: 'limQir', 'aria-label': tr('Qirgʻoq boʻyi mintaqasi, m'),
          onchange: (e: Event) => { const v = (e.target as HTMLInputElement).value.trim(); if (v === '') upd(l.id, { qir: undefined }); else if (+v >= 0 && +v <= 500) upd(l.id, { qir: +v }); } });
        // 22.12 (UA): qirgʻoq qiyaligi — Водний кодекс України, ст. 88: > 3° — himoya tasmasi ikki barobar (avtomatik)
        if (this.normSet() === 'UA' && (st === 'daryo' || st === 'kol')) ed.append(h('div', { class: 'row' }, h('div', { class: 'field grow' }, h('label', {}, tr('Qirgʻoq qiyaligi (> 3° — tasma ikki barobar)')),
          h('span', { class: 'unit' }, h('input', { type: 'number', class: 'input', id: 'limSlope', min: 0, max: 90, step: 'any', value: l.slope ?? '', placeholder: '—',
            onchange: (e: Event) => { const v = (e.target as HTMLInputElement).value.trim(); if (v === '') upd(l.id, { slope: undefined }); else if (+v >= 0 && +v <= 90) upd(l.id, { slope: +v }); } }), h('span', {}, '°')))));
        if (st !== 'bezak') ed.append(h('div', { class: 'row' }, h('div', { class: 'field grow' }, h('label', {}, tr('Qirgʻoq boʻyi mintaqasi (qurib boʻlmaydi)')), h('span', { class: 'unit' }, qir, h('span', {}, 'm')))),
          h('span', { class: 't-small', 'data-suvref': l.id }, zz.shore.ref),
          h('div', { class: 'note warn', 'data-suvlost': '' }, tr('VM 981-son qarori LexUz da 23.06.2026 dan kuchini yoʻqotgan, oʻrnini bosuvchi hujjat aniqlanmagan. Kengliklar — oraliqning quyi chegarasi (talqin); amaldagi hujjat boʻyicha tekshiring.')));
      }
      // 06.11 (c63): VM 101-son qarori, 1-ilova, 50-band — turi: amaldagi (maydon boʻyicha 300 / 500 m), qishloq va kolumbariy (≥ 50 m),
      // kuydirishdan keyin dafn va yopiq (100 m); turar joy, jamoat binolari devoridan ≥ 100 m
      if (l.kind === 'qabriston') {
        const open = l.sub?.open !== false, kind = !open ? 'closed' : l.sub?.rural ? 'rural' : l.sub?.memorial ? 'kolumb' : l.sub?.crem ? 'crem' : 'shahar';
        ed.append(h('div', { class: 'seg sm full', role: 'group', 'aria-label': tr('Qabriston') },
          h('button', { 'aria-pressed': open, 'data-qab': 'open', onclick: () => upd(l.id, { sub: { open: true } }) }, tr('Amaldagi')),
          h('button', { 'aria-pressed': !open, 'data-qab': 'closed', onclick: () => upd(l.id, { sub: { open: false } }) }, tr('Yopilgan'))));
        if (open) {
          const QT = [['shahar', 'Shahar', 'Yangi yoki amaldagi qabriston: 20–40 ga — 500 m, 20 ga dan kichik — 300 m'], ['rural', 'Qishloq', 'Qishloq qabristoni (1000 xonadondan kam aholi punkti): ≥ 50 m'], ['kolumb', 'Kolumbariy', 'Kolumbariy: ≥ 50 m'], ['crem', 'Kuydirish', 'Kuydirishdan keyin dafn etiladigan qabriston: 100 m']] as const;
          const qb = ([k, t, d]: typeof QT[number]) => h('button', { 'aria-pressed': kind === k, 'data-qab': k, title: tr(d), onclick: () => upd(l.id, { sub: { open: true, ...(k === 'rural' ? { rural: true } : k === 'kolumb' ? { memorial: true } : k === 'crem' ? { crem: true } : {}) } }) }, tr(t));
          ed.append(h('div', { class: 'col', role: 'group', 'aria-label': tr('Qabriston turi'), id: 'limQabT', style: 'gap:4px' },
            h('div', { class: 'seg sm full' }, qb(QT[0]), qb(QT[1])), h('div', { class: 'seg sm full' }, qb(QT[2]), qb(QT[3]))));
        }
        ed.append(h('span', { class: 't-small', 'data-qabnote': '' }, tr(!open ? 'Yopilganlik rasmiy hujjat bilan tasdiqlanadi. Yopiq qabriston SMZ i 100 m — sanitariya-epidemiologiya xizmati bilan kelishib 50 m gacha kamaytirilishi mumkin, lekin turar joy va jamoat binolari devoridan kamida 100 m qoladi (VM 101-son qarori, 1-ilova, 50-band).'
          : 'VM 101-son qarori, 1-ilova, 50-band: SMZ da turar joy va jamoat binolari qurish taqiqlanadi. Alohida talab — turar joy, jamoat binolari (maktab, MTM, poliklinika, savdo, mehmonxona, maʼmuriy bino, ofis — ShNQ 2.08.02-23, 4-bob 170-band, 8-bob, 882-band) va dam olish zonalari devoridan qabristongacha kamida 100 m (sahnada binafsha uzuq chiziq); garaj, avtoturargoh, ombor, sanoat, muhandislik va yoʻl bu oraliqda mumkin. Markazlashmagan suv taʼminotida SMZ 500 m gacha oshirilishi mumkin — kerak boʻlsa SMZ ni qoʻlda kiriting.')));
      }
      const buf = h('input', { type: 'number', class: 'input', min: 0, max: 2000, step: 1, value: l.szz ?? '', placeholder: String(withPN(this.normSet(), () => szzOf({ ...l, szz: undefined }, aHa)).m), id: 'limBuf', 'aria-label': tr('Bufer, m'),
        onchange: (e: Event) => { const v = (e.target as HTMLInputElement).value.trim(); if (v === '') upd(l.id, { szz: undefined }); else if (+v >= 0 && +v <= 2000) upd(l.id, { szz: +v }); } });
      ed.append(h('div', { class: 'row', style: 'align-items:flex-end' },
        h('div', { class: 'field grow' }, h('label', {}, tr(l.kind === 'elu' ? 'Zona, har tomonga' : l.kind === 'suv' ? 'Suvni muhofaza qilish zonasi' : 'SMZ (bufer)')), h('span', { class: 'unit' }, buf, h('span', {}, 'm'))),
        h('button', { class: 'btn icon-btn btn-danger', id: 'limDel', 'aria-label': tr('Cheklovni oʻchirish'), title: tr('Cheklovni oʻchirish'), onclick: () => { this.selLimit = null; this.scene.selectLimit(null); this.run(() => this.store.dispatch({ type: 'removeLimit', id: l.id })); } }, svgIcon(IC.trash))));
      ed.append(h('span', { class: 't-small', 'data-limref': l.id }, `${z.ref} · ${z.flag === 'NORMA' ? tr('norma') : z.flag === 'TALQIN' ? tr('talqin — tasdiqlash kerak') : z.flag === 'AMALIYOT' ? tr('amaliyot — amaldagi normada qiymat yoʻq, baholanmaydi') : tr('taxmin')}${z.cls ? ` · ${tf('${c} sinf', { c: z.cls })}` : ''}`));
      it.nodes.push(ed);
    });
    const limQ = longList(list, llItems, this.ll.lim, () => this.renderPanel(), { id: 'limList' });
    if (limQ) box.append(limQ);
    box.append(list, h('span', { class: 't-small' }, tr('Shtrix — qurib boʻlmaydigan joy; uzuq kontur — SMZ (SanQvaN 0103-25, 12-band: turar joy, maktab, MTM, sogʻliqni saqlash, sport, park taqiqlanadi). ELU zonasi — VMQ № 1050, 14-band va SanQvaN 0103-25, 15-band ning kattasi.')));
    return box;
  }

  private accessBlock(): HTMLElement {
    const doc = this.store.doc, b = this.ctxMgr.current, box = h('div', { class: 'col', id: 'accessBox' });
    if (!doc.site || !b || !doc.context.loaded) { box.append(h('span', { class: 't-small' }, tr('Atrof yuklangach — uchastkaga tutash yoʻllar va ularning toifasi shu yerda chiqadi.'))); return box; }
    const k = [doc.site, b, doc.origin, doc.removedRoads, doc.streets];
    if (!this.accessMemo || !this.accessMemo.k.every((x, i) => x === k[i])) {
      const skip = new Set([...(doc.removedRoads ?? []), ...doc.streets.flatMap(s => s.osm != null ? [s.osm] : [])]);
      this.accessMemo = { k, v: siteAccess(doc.site.rings[0], this.ctxRoads(), doc.origin, 30, skip) };
    }
    const A = this.accessMemo.v, G: Record<string, string> = { magistral: 'magistral', tuman: 'tuman ahamiyatidagi', mahalliy: 'mahalliy', xizmat: 'xizmat yoʻli' };
    if (!A.length) { box.append(h('div', { class: 'note warn' }, tr('Uchastka chegarasidan 30 m ichida yoʻl yoʻq — kirish uchun koʻcha chizish kerak (2-qadam).'))); return box; }
    box.append(h('div', { class: 'group' }, ...A.slice(0, 5).map(a => h('div', { class: 'li', 'data-acc': a.group },
      h('span', { class: 'k' }, h('i', { class: `acc-dot acc-${a.group}` }), a.name || tr('nomsiz yoʻl'), h('span', { class: 'sub' }, `${tr(G[a.group])} · ${a.cls}${a.oneway ? ' · ' + tr('bir tomonlama') : ''}`),
        (() => { const v = accessVerdict(a); return h('span', { class: `acc-v acc-v-${v.s}`, 'data-accv': v.s }, tr(v.t)); })()),
      h('span', { class: 'v' }, `${fmt(a.len)} m`)))));
    if (!A.some(a => accessVerdict(a).s !== 'warn')) box.append(h('div', { class: 'note warn', id: 'accWarn' }, tr('Uchastkaga faqat magistral yoʻl tutashgan — kirish uchun yon (mahalliy) yoʻl yoki chorraha kerak (2-qadam «Koʻchalar»).')));
    box.append(h('span', { class: 't-small' }, tr('ShNQ 2.07.06-24, 1-ilova: koʻcha-yoʻllar tasnifi. Toifa OSM dan — taxminiy.')));
    box.append(h('span', { class: 't-small' }, tr('Ulanish nuqtalari va burilishlar — 2-qadam «Koʻchalar».')));
    return box;
  }

  private uchastkaPanel(body: HTMLElement): void {
    const doc = this.store.doc, area = this.last?.d.siteHa ?? 0;
    // kiritilgan oʻlcham panel qayta chizilganda (masalan, atrof yuklanib boʻlganda) yoʻqolmasin
    const w = h('input', { type: 'number', class: 'input', min: 10, max: 4000, value: this.rectWH[0], id: 'rw', 'aria-label': tr('Eni, m'), oninput: (e: Event) => { const v = +(e.target as HTMLInputElement).value; if (v > 0) this.rectWH[0] = v; } }) as HTMLInputElement;
    const hh = h('input', { type: 'number', class: 'input', min: 10, max: 4000, value: this.rectWH[1], id: 'rh', 'aria-label': tr('Boʻyi, m'), oninput: (e: Event) => { const v = +(e.target as HTMLInputElement).value; if (v > 0) this.rectWH[1] = v; } }) as HTMLInputElement;
    const drawing = this.tool instanceof PolygonTool && !this.limDraw, picking = this.tool instanceof ClickTool;
    body.append(doc.site
      ? h('div', { class: 'group flat', style: 'padding:10px 12px;display:flex;align-items:center;gap:10px' }, h('div', { class: 'kpi', style: 'flex:1' }, h('b', { id: 'siteHa' }, `${fmt(area, 2)} ga`), h('span', {}, tr('Uchastka maydoni'))), h('span', { class: 'chip ok' }, h('i'), tr('Yopiq')))
      : h('div', { class: 'note' }, tr('Uchastka hali chizilmagan.')));
    body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Chizish'))));
    if (drawing) body.append(h('button', { class: 'btn btn-primary btn-block', id: 'drawSite', onclick: () => this.endTool() }, tr('Chizishni toʻxtatish')),
      h('span', { class: 't-small' }, tr('Bosing — nuqta qoʻying · Backspace — oxirgisini oʻchirish · Esc — bekor')));
    else body.append(h('div', { class: 'row' },
      h('button', { class: 'btn grow', id: 'drawSite', onclick: () => this.setTool(new PolygonTool(this.scene, r => {
        const f = frame(this.store.doc.origin);   // joriy markaz (panel chizilgandan beri koʻchgan boʻlishi mumkin)
        void this.putSite([r.map(f.toGeo)], () => { this.setTool(null); this.fitSiteIfOut(); });
      }, toast)) }, ...icl(IC.pencil, tr(doc.site ? 'Qaytadan chizish' : 'Sahnada chizish'))),
      doc.site ? h('button', { class: 'btn icon-btn btn-danger', 'aria-label': tr('Uchastkani oʻchirish'), title: tr('Uchastkani oʻchirish'), onclick: () => this.run(() => this.store.dispatch({ type: 'clearSite' })) }, svgIcon(IC.trash)) : ''));
    const other = h('details', { class: 'how', id: 'siteMore' }, h('summary', {}, svgIcon(IC.info), tr('Boshqa usullar: fayldan yuklash, tahrirlash')));
    if (!drawing) other.append(h('div', { class: 'glabel' }, h('span', {}, tr('yoki fayldan yuklash'))),
      h('button', { class: 'btn btn-block', id: 'siteFile', onclick: () => this.pickBoundary((b, f) => {
        this.framedCtx = false;
        void this.putSite([b.rings[0]], () => { this.scene.frameDoc(this.store.doc); toast(tf('«${f}»: uchastka ${a} ga, ${c}${x}', { f, a: fmt(b.areaHa, 2), c: crsLabel(b.crs), x: b.polys > 1 ? tf(' (${n} ta poligondan eng kattasi)', { n: b.polys }) : '' })); });
      }) }, ...icl(IC.plus, tr('Chegarani fayldan yuklash'))),
      h('span', { class: 't-small' }, tr('GeoJSON, KML/KMZ yoki DXF. Koordinatalar: WGS84 yoki UTM (zona faylda yozilgan yoki loyiha hududi boʻyicha) — avtomatik aniqlanadi.')));
    if (this.ctxMgr.current && doc.context.loaded) {
      body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Kvartalni bosib aniqlash'))));
      if (doc.context.layers.roads) body.append(h('button', { class: picking ? 'btn btn-primary btn-block' : 'btn btn-block', id: 'pickBlock', onclick: () => picking ? this.setTool(null) : this.setTool(new ClickTool(tr('Yoʻllar orasidagi kvartal ichini bosing · Esc — bekor'), xy => this.pickBlock(xy))) }, tr(picking ? 'Aniqlashni toʻxtatish' : '⌖ Kvartalni bosib aniqlash')));
      body.append(h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Kvartal chegarasi') },
        ...([['mayda', 'Mayda: barcha koʻchalar'], ['yirik', 'Yirik: asosiy koʻchalar']] as const).map(([k, t]) => h('button', { 'aria-pressed': this.blockMode === k, 'data-bm': k, onclick: () => { this.blockMode = k; this.renderPanel(); } }, tr(t)))));
    }
    body.append(h('div', { class: 'glabel' }, h('span', {}, tr('yoki oʻlcham bilan, markazda'))),
      h('div', { class: 'row', style: 'align-items:flex-end' },
        h('div', { class: 'field grow' }, h('label', {}, tr('Eni')), h('span', { class: 'unit' }, w, h('span', {}, 'm'))),
        h('div', { class: 'field grow' }, h('label', {}, tr('Boʻyi')), h('span', { class: 'unit' }, hh, h('span', {}, 'm'))),
        h('button', { class: 'btn', id: 'rectSite', onclick: () => {
          const a = this.rectWH[0], b = this.rectWH[1]; if (!(a >= 10 && b >= 10)) { toast(tr('Kamida 10 m')); return; } if (a > 4000 || b > 4000) { toast(tr('Koʻpi bilan 4000 m')); return; }
          const m = this.scene.viewExtent().c;   // ekran markazida (xarita surilgan boʻlsa ham)
          const r: XY[] = [[-a / 2, -b / 2], [a / 2, -b / 2], [a / 2, b / 2], [-a / 2, b / 2]].map(([x, y]) => [x + m[0], y + m[1]] as XY);
          const f0 = frame(this.store.doc.origin);   // bosish paytidagi kadr (panel chizilgandan keyin markaz koʻchgan boʻlishi mumkin)
          void this.putSite([r.map(f0.toGeo)], () => this.scene.frameDoc(this.store.doc));
        } }, tr('Qoʻyish'))),
      h('span', { class: 't-small' }, '10–4000 m.'));
    (doc.site ? body : other).append(h('div', { class: 'glabel' }, h('span', {}, tr('Tahrirlash'))),
      h('div', { class: 'group flat', id: doc.site ? 'siteEditHint' : undefined },
        ...([['Burchakni surish', 'sudrash'], ['Yangi burchak', 'oraliq nuqta'], ['Burchakni oʻchirish', '2× bosish'], ['Yopishishni oʻchirish', 'Shift']] as const).map(([k, v]) => h('div', { class: 'li' }, h('span', { class: 'k' }, tr(k)), h('span', { class: 'kbd' }, tr(v))))),
      h('span', { class: 't-small' }, tr('Chizish: bosing — nuqta, birinchi nuqtani bosing yoki Enter — yopish. Sudrab kamerani aylantirasiz.')));
    body.append(other);
  }

  /* ===== 3-qadam: Koʻchalar (22.12, egasi: «profillar qismida juda koʻp variantlar … chalkash»): Toʻr · Chizish; profil — bitta kartada, bitta «narvon»da (ui/profiltanlov.ts) ===== */
  /** null — avtomatik: koʻcha yoʻq boʻlsa «Toʻr», bor boʻlsa «Chizish»; 'prof' — profil narvoni ochiq */
  private kochaTab: 'tor' | 'prof' | 'chiz' | null = null;
  /** narvon nima uchun ochilgan: koʻcha (tanlangani, boʻlmasa yangisi) yoki toʻrning asosiy / ikkilamchi / perimetr koʻchalari */
  private profKim: 'st' | 'main' | 'minor' | 'perim' = 'st';
  private profHol = { q: '', ochiq: new Set(['loyiha', 'asosiy']), kir: true };
  private profSk = 0;
  private stubMemo: { k: unknown[]; v: Stub[] } | null = null;
  /** 12.11 (egasi): uchastka chegarasida toʻxtagan mavjud (OSM) yoʻllar va ularning ichkariga davomi */
  private stubs(): Stub[] {
    const doc = this.store.doc; if (!doc.site || !doc.context.loaded || !doc.context.layers.roads || !this.ctxMgr.current) return [];
    const roads = this.ctxRoads(), k = [doc.site, doc.streets, doc.removedRoads, roads, doc.origin];
    if (this.stubMemo && this.stubMemo.k.every((x, i) => x === k[i])) return this.stubMemo.v;
    const fr = frame(doc.origin), gone = new Set(doc.removedRoads ?? []);
    const v = roadStubs(doc.site.rings[0].map(fr.toLocal), roads.filter(r => !gone.has(r.id)).map(r => ({ id: r.id, cls: r.cls, sub: r.sub, pts: r.pts.map(fr.toLocal) })), doc.streets.map(x => x.axis.map(fr.toLocal)));
    this.stubMemo = { k, v }; return v;
  }
  /* 11.12 (egasi: «Koʻchalar qadamiga kirganda uchastkadagi mavjud koʻchalar birma-bir saqlanadi yoki oʻchiriladi»; panel toʻlib ketmasin):
     bitta karta — soni, yashirib-ochiladigan roʻyxat, «Hammasini saqlash / oʻchirish», chegarada toʻxtagan yoʻllar qatori.
     Roʻyxatda koʻcha bosilsa — sahna qorongʻulashadi, faqat shu koʻcha yorqin (cheklovdagi qabriston kabi), Esc — yopish, ↑/↓ — qoʻshni koʻcha.
     Holat yangi maʼlumot emas: «saqlanadi» — loyiha koʻchasi (streets[].osm), «oʻchiriladi» — removedRoads, «belgilanmagan» — ikkalasida ham yoʻq
     (toʻr qoʻllanganda belgilanmaganlar avvalgidek loyihaga olinadi). */
  private mkOpen = false;
  private mkSel: number | null = null;
  private mkMemo: { k: unknown[]; v: MkRow[] } | null = null;
  private mkRows(): MkRow[] {
    const doc = this.store.doc; if (!doc.site || !this.ctxMgr.current) return [];
    const roads = this.ctxRoads(), k = [doc.site, doc.streets, doc.removedRoads, roads, doc.origin];
    if (this.mkMemo && this.mkMemo.k.every((x, i) => x === k[i])) return this.mkMemo.v;
    const fr = frame(doc.origin), site = doc.site.rings[0].map(fr.toLocal);
    const adopted = new Set(doc.streets.flatMap(s => (s.osm != null ? [s.osm] : []))), gone = new Set(doc.removedRoads ?? []);
    const inLen = (a: XY[]) => { let L = 0; for (let i = 1; i < a.length; i++) { const p = a[i - 1], q = a[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(d / 4));
      for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; if (pointIn([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], [site])) L += d / n; } } return L; };
    const by = new Map<string, MkRow>();
    for (const r of roads) {
      const loc = r.pts.map(fr.toLocal); if (!lineHitsRing(loc, site)) continue;
      // piyoda yoʻlaklari va xizmat yoʻllari — bittadan umumiy qator (roʻyxat uzun boʻlmasin); koʻchalar — nomi boʻyicha
      const grp = MK_FOOT.test(r.cls) ? 'foot' as const : r.cls === 'service' ? 'service' as const : undefined;
      const key = grp ? `g:${grp}` : r.name ? `n:${r.name}:${r.cls}` : `i:${r.id}`;
      let row = by.get(key); if (!row) { row = { key: r.id, ids: [], name: grp ? '' : r.name ?? '', cls: r.cls, len: 0, lines: [], st: null, ...(grp ? { grp } : {}) }; by.set(key, row); }
      if (!row.ids.includes(r.id)) row.ids.push(r.id);
      row.len += inLen(loc); row.lines.push(loc);
    }
    const v = [...by.values()].filter(r => r.grp || r.len >= 10).sort((a, b) => (a.grp ? 1 : 0) - (b.grp ? 1 : 0) || b.len - a.len);
    // yoʻlak va xizmat yoʻli loyiha koʻchasiga olinmaydi: «saqlash» — atrofda qoladi (olib tashlanmagan)
    for (const r of v) r.st = r.ids.every(id => gone.has(id)) ? 'del' : r.grp || r.ids.every(id => adopted.has(id)) ? 'keep' : null;
    this.mkMemo = { k, v }; return v;
  }
  private mkTitle(r: MkRow): string { return r.grp ? `${tr(r.grp === 'foot' ? 'Piyoda yoʻlaklari' : 'Xizmat yoʻllari')} · ${r.ids.length}` : r.name || tr('Nomsiz koʻcha'); }
  private mkKind(cls: string): string { return tr(MK_FOOT.test(cls) ? 'Piyoda yoʻlagi' : cls === 'service' ? 'Xizmat yoʻli' : /^(residential|living_street|unclassified)$/.test(cls) ? 'Turar joy koʻchasi' : 'Shahar koʻchasi'); }
  /** Saqlash — loyiha koʻchasiga olinadi (profil mavjud yoʻl sinfidan), oʻchirilgan boʻlsa qaytariladi; bitta qadam (Ctrl+Z) */
  private mkKeep(rows: MkRow[]): void {
    const doc = this.store.doc, fr = frame(doc.origin), R = doc.context.radius, prev = this.plan(), ids = new Set(rows.flatMap(r => r.ids));
    const have = new Set(doc.streets.flatMap(s => (s.osm != null ? [s.osm] : [])));
    this.run(() => {
      const rr0 = this.store.doc.removedRoads ?? [], rr = rr0.filter(x => !ids.has(x));
      if (rr.length !== rr0.length) this.store.dispatch({ type: 'setRemovedRoads', ids: rr });
      const street = new Set(rows.filter(r => !r.grp).flatMap(r => r.ids));
      for (const r of this.ctxRoads()) {
        if (!street.has(r.id) || have.has(r.id)) continue;
        const loc = r.pts.map(fr.toLocal), axis = clipLine(loc, -R, -R, R, R).sort((a, b) => b.length - a.length)[0] ?? loc; if (axis.length < 2) continue;
        this.store.dispatch({ type: 'addStreet', axis: axis.map(fr.toGeo), profile: profileForOsm(r.cls), osm: r.id });
      }
    });
    this.regenAfterStreets(prev); this.renderPanel();
  }
  /** Oʻchirish — loyihaga olingan boʻlsa koʻcha olib tashlanadi; mavjud yoʻl sahnada, kvartal chegarasida va chizmada boʻlmaydi */
  private mkDel(rows: MkRow[]): void {
    const ids = new Set(rows.flatMap(r => r.ids)), prev = this.plan(), drop = this.store.doc.streets.filter(s => s.osm != null && ids.has(s.osm));
    this.run(() => {
      for (const s of drop) this.store.dispatch({ type: 'removeStreet', id: s.id });
      const rr = this.store.doc.removedRoads ?? [], add = [...ids].filter(x => !rr.includes(x));
      if (add.length) this.store.dispatch({ type: 'setRemovedRoads', ids: [...rr, ...add] });
    });
    if (drop.length) this.regenAfterStreets(prev);
    this.renderPanel();
  }
  private mkPick(key: number | null): void {
    const row = key == null ? null : this.mkRows().find(r => r.key === key) ?? null;
    this.mkSel = row ? row.key : null;
    if (row) {
      if (this.osmPick) { this.osmPick = null; this.selVtx = null; this.scene.setPreview([]); }
      const doc = this.store.doc, R = doc.context.radius, lines = row.lines.flatMap(l => clipLine(l, -R, -R, R, R)).filter(l => l.length >= 2);
      this.scene.setRoadFocus(lines);
      // yorliq — sahna ustida, tepada markazda (cheklovdagi koʻk yorliq uslubida): nomi, uzunligi, Esc
      let tag = this.el.scene.querySelector<HTMLElement>('#mkTag');
      if (!tag) { tag = h('div', { id: 'mkTag', style: 'position:absolute;top:16px;left:50%;transform:translateX(-50%);z-index:30;display:flex;align-items:center;gap:10px;background:var(--ink);color:var(--surface);font-weight:600;font-size:13px;padding:6px 8px 6px 14px;border-radius:999px;white-space:nowrap' }); this.el.scene.append(tag); }
      { const sr = this.el.scene.getBoundingClientRect(), pr = this.el.panel.getBoundingClientRect(), l = Math.max(sr.left, pr.right) - sr.left;   // koʻrinadigan sahna (panel oʻngi) markazi
        tag.style.left = `${l + (sr.width - l) / 2}px`; tag.style.top = `${Math.max(16, pr.top - sr.top + 12)}px`; }
      tag.replaceChildren(h('span', {}, `${this.mkTitle(row)} · ${fmt(row.len)} m`),
        h('button', { style: 'border:0;background:color-mix(in srgb,currentColor 18%,transparent);color:inherit;font:inherit;font-weight:500;font-size:12px;padding:3px 10px;border-radius:999px;cursor:pointer', onclick: () => this.mkPick(null) }, `Esc · ${tr('Yopish')}`));
      const site = doc.site!.rings[0].map(frame(doc.origin).toLocal), inS = lines.flat().filter(p => pointIn(p, [site])), P = inS.length ? inS : lines.flat();
      if (P.length) { const xs = P.map(p => p[0]), ys = P.map(p => p[1]), d = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
        this.scene.frameView((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, d * 1.1 + 120); }
      this.mkOpen = true;
    } else { this.scene.setRoadFocus(null); this.el.scene.querySelector('#mkTag')?.remove(); }
    this.renderPanel();
    if (row) this.el.panel.querySelector(`[data-mk="${row.key}"]`)?.scrollIntoView({ block: 'nearest' });
  }
  private mkCard(body: HTMLElement, fr: ReturnType<typeof frame>): void {
    const doc = this.store.doc, rows = this.mkRows(), st = this.stubs();
    if (this.mkSel != null && !rows.some(r => r.key === this.mkSel)) { this.mkSel = null; this.scene.setRoadFocus(null); this.el.scene.querySelector('#mkTag')?.remove(); }
    if (!rows.length && !st.length) return;
    const nu = rows.filter(r => !r.st).length, nk = rows.filter(r => r.st === 'keep').length, nd = rows.filter(r => r.st === 'del').length, notDel = rows.filter(r => r.st !== 'del');
    // 22.12: har koʻcha — bitta qator, ikki belgi (saqlash, oʻchirish); bosilgani — holati. Avval tanlangan qator yoyilib, «Saqlash / Oʻchirish» ikki marta chiqardi
    const belgi = (r: MkRow, st: 'keep' | 'del', nom: string, ic: string, qil: () => void) => h('button', { type: 'button', id: r.key === this.mkSel ? (st === 'keep' ? 'mkKeep' : 'mkDel') : null, 'aria-pressed': r.st === st, title: nom, 'aria-label': `${this.mkTitle(r)}: ${nom}`, onclick: (e: Event) => { e.stopPropagation(); qil(); } }, svgIcon(ic));
    const row = (r: MkRow) => h('div', { class: r.key === this.mkSel ? 'li mk-r mk-s' : 'li mk-r', 'data-mk': r.key, onclick: () => this.mkPick(r.key === this.mkSel ? null : r.key) },
      h('button', { type: 'button', class: 'k', 'aria-pressed': r.key === this.mkSel }, h('span', { class: 'mk-n' }, this.mkTitle(r)), h('span', { class: 'sub' }, r.grp ? `${fmt(r.len)} m · ${tr('saqlansa — atrofda qoladi')}` : `${this.mkKind(r.cls)} · ${fmt(r.len)} m · ${tr('saqlansa')}: ${profileById(profileForOsm(r.cls)).name}`)),
      h('span', { class: 't-small' }, `${fmt(r.len)} m`),
      h('span', { class: 'mk-h', role: 'group' }, belgi(r, 'keep', tr('Saqlash'), IC.check, () => this.mkKeep([r])), belgi(r, 'del', tr('Oʻchirish'), IC.trash, () => this.mkDel([r]))));
    const segs = st.map(x => [x.axis[0], x.axis[x.axis.length - 1]] as [XY, XY]);
    body.append(h('div', { class: 'group', id: 'mkCard' },
      rows.length ? h('button', { class: 'li', id: 'mkHead', 'aria-expanded': this.mkOpen, onclick: () => { this.mkOpen = !this.mkOpen; if (!this.mkOpen && this.mkSel != null) this.mkPick(null); else this.renderPanel(); } },
        h('span', { class: 'k' }, h('b', {}, tf('Mavjud koʻchalar: ${n}', { n: rows.length })),
          h('span', { class: 'sub' }, nu ? tf('${n} tasi belgilanmagan · koʻchani tanlab, saqlang yoki oʻchiring', { n: nu }) : tf('${a} tasi saqlanadi, ${b} tasi oʻchiriladi', { a: nk, b: nd }))),
        svgIcon(IC.chevDown)) : '',
      rows.length && this.mkOpen ? h('div', { id: 'mkList' }, ...rows.map(row)) : '',
      // 22.12: hammasi belgilangach tugmalar yashirinadi (roʻyxat ochilsa — yana koʻrinadi). Faqat xizmat yoʻllari boʻlsa, ular sukutda saqlanadi — «Oʻchirish» bir bosishda turadi
      rows.length && (nu || this.mkOpen || (!nd && rows.every(r => r.grp))) ? h('div', { class: 'li mk-t' },
        nk < rows.length ? h('button', { class: 'btn btn-sm', id: 'mkKeepAll', title: tr('Hammasini saqlash'), 'aria-label': tr('Hammasini saqlash'), onclick: () => this.mkKeep(rows) }, tr('Saqlash')) : '',
        notDel.length ? h('button', { class: 'btn btn-sm', id: 'siteRoadsDel', title: tf('Hammasini oʻchirish (${n})', { n: notDel.length }), 'aria-label': tf('Hammasini oʻchirish (${n})', { n: notDel.length }), onclick: () => { this.mkDel(notDel); toast(tf('${n} ta yoʻl olib tashlandi · Ctrl+Z — bekor qilish', { n: notDel.length })); } }, `${tr('Oʻchirish')} (${notDel.length})`) : '') : '',
      // 12.11 (egasi): uchastka chegarasida toʻxtagan mavjud yoʻllarni ichkariga davom ettirish (core/roadstubs)
      st.length ? h('div', { id: 'stubCard' },
        h('div', { class: 'li' }, h('button', { class: 'k kq-b', id: 'stubShow', title: tr('Koʻrsatish'), onclick: () => this.scene.setIssues(doc, { pts: segs.map(q => q[0]), need: { segs } }) }, tf('Chegarada toʻxtagan: ${n}', { n: st.length }), h('span', { class: 'sub' }, tr('Uchastka ichiga davom ettirib, loyiha koʻchasiga ulash mumkin'))),
          h('button', { class: 'btn btn-sm', id: 'stubGo', onclick: () => {
            const prev = this.plan(); this.scene.setIssues(doc, null);
            this.run(() => { for (const x of st) this.store.dispatch({ type: 'addStreet', axis: x.axis.map(fr.toGeo), profile: x.profile }); });
            this.regenAfterStreets(prev); this.renderPanel();
            toast(tf('${n} ta yoʻl davom ettirildi · Ctrl+Z — qaytarish', { n: st.length }));
          } }, tr('Davom ettirish')))) : ''));
  }
  /** 22.12 (egasi: «baʼzilari 2–3 marta takrorlanar»): har ish bitta joyda, koʻchaning oʻzida. Yon panelda — ikki tugma, tekshiruv qatori va roʻyxat;
   *  kesim — koʻcha bosilganda (kochalenta.ts), burilish joyi, aylanma, nuqta amallari va mavjud koʻcha — oʻsha joyning kartasida (kochatugun.ts) */
  private kochaPanel(body: HTMLElement): void {
    const doc = this.store.doc, fr = frame(doc.origin), drawing = this.tool instanceof LineTool, lentada = !!this.lentaKocha();
    if (this.kochaTab == null) this.kochaTab = doc.streets.length ? 'chiz' : 'tor';
    if ((drawing && (this.kochaTab === 'tor' || (this.kochaTab === 'prof' && this.profKim !== 'st'))) || (this.osmPick && this.kochaTab === 'prof')) this.kochaTab = 'chiz';
    this.showRedLines();   // 02.12: shahar bosh rejasi qizil chiziqlari — qatlam keyin yuklansa yoki toifa oʻchirilsa ham sahna mos boʻlsin
    if (this.kochaTab === 'prof') { body.append(this.profilNarvoni(drawing)); return; }
    const tor = this.kochaTab === 'tor';
    body.append(h('div', { class: 'kq-t' },
      h('button', { class: tor ? 'btn' : 'btn btn-primary', id: 'drawStreet', onclick: () => drawing ? this.endTool() : this.chizishBoshla() }, ...(drawing ? icl(IC.check, tr('Chizishni tugatish')) : icl(IC.plus, tr('Koʻcha chizish')))),
      drawing ? '' : h('button', { class: tor ? 'btn btn-primary' : 'btn', 'data-ktab': 'tor', 'aria-pressed': tor, onclick: () => { if (!tor && this.selStreet) this.pickStreet(null); this.kochaTab = tor ? 'chiz' : 'tor'; this.torSoya(null); this.renderPanel(); } }, ...icl(TOR_IC, tr('Toʻr')))));
    if (drawing) body.append(h('div', { class: 'group' }, profilQator(profileById(this.profile), { ktab: true, tasma: true, yorliq: tr('Yangi koʻcha'), onclick: () => this.profOch('st') })));
    else {
      // 11.12 (egasi): uchastkadagi mavjud koʻchalar va chegarada toʻxtagan yoʻllar — bitta kartada (12.11 stubCard shu kartaning qatori)
      this.mkCard(body, fr); this.yolQaytar(body);
      if (tor) { if (doc.site) this.gridPanel(body); else body.append(h('div', { class: 'note' }, tr('Avval uchastkani chizing'))); }
      if (doc.streets.length) this.kochaTek(body);
    }
    if (!tor) this.kochaRoyxat(body, fr, drawing, lentada);
    // 13.11 (egasi: «koʻcha kesimini 2-boʻlimda yoʻqmi?»): kesim chizigʻi doim koʻrinadi — lenta ochiq boʻlsa oʻsha koʻchaning kesimi ustida, boʻlmasa shu yerda
    if (doc.streets.length && !lentada && !drawing) this.cutCard(body);
    if (!tor && !drawing) this.redLinePanel(body);
  }
  private chizishBoshla(): void {
    const fr = frame(this.store.doc.origin);
    this.setTool(new LineTool(this.scene, r => {
      this.run(() => this.store.dispatch({ type: 'addStreet', axis: r.map(fr.toGeo), profile: this.profile }));
      this.yangiSt = this.store.doc.streets[this.store.doc.streets.length - 1]?.id ?? null;
      if (this.tool) this.el.hint.textContent = this.tool.hint;
    }, toast, this.snapStreet));
  }
  /** Profil tanlovini ochish — hamma joydan bitta yoʻl: karta, koʻcha lentasi, toʻrdagi uch qator */
  private profOch(kim: 'st' | 'main' | 'minor' | 'perim'): void {
    this.profSk = this.el.panel.querySelector('.body')?.scrollTop ?? 0; this.profKim = kim; this.kochaTab = 'prof'; this.profHol.q = ''; this.profHol.kir = true;
    if (this.panelOpen) this.renderPanel(); else this.togglePanel(true);
    const b = this.el.panel.querySelector('.body'); if (b) b.scrollTop = 0;
  }
  private profYop(): void { this.kochaTab = this.profKim === 'st' ? 'chiz' : 'tor'; this.renderPanel(); const b = this.el.panel.querySelector('.body'); if (b) b.scrollTop = this.profSk; }
  private profilNarvoni(drawing: boolean): HTMLElement {
    const doc = this.store.doc, kim = this.profKim, g = this.grid, mine = doc.profiles ?? [], st = kim === 'st' && !drawing && !this.osmPick ? doc.streets.find(x => x.id === this.selStreet) : undefined;
    return narvon({
      norm: this.normSet(),
      kim: st ? tf('Koʻcha ${n}', { n: doc.streets.indexOf(st) + 1 }) : tr(kim === 'main' ? 'Asosiy koʻchalar' : kim === 'minor' ? 'Ikkilamchi koʻchalar' : kim === 'perim' ? 'Perimetr koʻchasi' : this.osmPick ? 'Mavjud koʻcha' : 'Yangi koʻcha'),
      guruhlar: [...(mine.length ? [{ id: 'loyiha', nom: tr('Loyiha (Koʻchasoz)'), roy: mine }] : []), { id: 'asosiy', nom: tr('Asosiy'), roy: PROFILES }, ...[...new Set(PRESET_PROFILES.map(p => p.group))].map(q => ({ id: q, nom: q, roy: PRESET_PROFILES.filter(p => p.group === q) }))],
      joriy: st?.profile ?? (kim === 'st' ? this.profile : kim === 'perim' ? this.gridPerimProf : g.profiles[kim]),
      hol: this.profHol,
      tanla: p => {
        // tanlangan koʻchada — kiyib koʻrgandek: narvon ochiq qoladi, koʻcha va uning lentasi darrov almashadi
        if (st) { const prev = this.plan(); this.profile = p.id; this.run(() => this.store.dispatch({ type: 'updateStreet', id: st.id, patch: { profile: p.id } })); this.regenAfterStreets(prev, 400, true); return; }
        if (kim === 'st') this.profile = p.id; else if (kim === 'perim') this.gridPerimProf = p.id; else g.profiles = { ...g.profiles, [kim]: p.id };
        this.profYop();
      },
      yop: () => this.profYop(),
    });
  }

  private profSrc(clause: string): string { return this.normSet() === 'UZ' ? `ShNQ 2.07.01-23, ${clause}` : this.normSet() === 'UA' ? 'ДБН В.2.3-5:2018, табл. 5.1; ДБН Б.2.2-12:2019, п. 10.7.6' : tr('andoza (ShNQ 2.07.01-23 asosida)'); }

  /** Koʻchalardagi kamchiliklar. ShNQ 2.07.06-24: 57-band — berk koʻcha R ≥ 15 m aylana yoki 20 × 20 m maydoncha bilan tugaydi, 106-band — berk TOR koʻcha ≤ 150 m.
   *  ula — uchi 40 m gacha yoʻlga yetmagan (burilish joyi qoʻyilgan uch — muallif qarori, hisobga olinmaydi), berk — burilish joyi yoʻq, ochiq — chegarada tugab, hech qanday yoʻlga ulanmagan (atrof yuklanmaguncha nomaʼlum, sanalmaydi), qab — qabriston ustidan oʻtgan */
  private kamMemo: { k: unknown[]; v: Kamchilik } | null = null;
  private kamchilik(): Kamchilik {
    const doc = this.store.doc, ua = this.normSet() === 'UA', k = [doc.streets, doc.site, doc.limits, doc.removedRoads, doc.profiles, doc.origin, doc.context.loaded, this.ctxRoads(), ua];
    if (this.kamMemo?.k.every((x, i) => x === k[i])) return this.kamMemo.v;
    const fr = frame(doc.origin), uch = this.streetEndPatches(doc).uch, ula = uch.filter(u => !doc.streets.find(s => s.id === u.sid)?.ends?.[u.end]), ulanadi = new Set(ula.map(u => `u:${u.sid}:${u.end}`));
    const berk = this.tugunlar().filter(n => n.t === 'end' && n.dead), Q = (doc.limits ?? []).filter(l => l.kind === 'qabriston' && l.rings?.[0]).map(l => l.rings![0].map(fr.toLocal));
    // 04.12 (sinov 22-band): koʻcha qabriston hududini kesib oʻtadi — ogohlantirish
    const qab = !Q.length ? [] : doc.streets.filter(st => { const A = st.axis.map(fr.toLocal); return A.some((b, i) => { if (!i) return false; const a = A[i - 1], n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let j = 0; j <= n; j++) { const p: XY = [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]; if (Q.some(r => pointIn(p, [r]))) return true; } return false; }); }).map(s => s.id);
    const v: Kamchilik = { uch, ula, berk: berk.filter(n => n.t === 'end' && !n.has && !ulanadi.has(n.id)), uzun: berk.filter(n => n.t === 'end' && (ua ? n.len > UA_DEAD.len : !!n.narrow && n.len > 150)), ochiq: doc.context.loaded && this.ctxMgr.current ? this.looseEnds(doc) : [], qab };
    this.kamMemo = { k, v }; return v;
  }
  /** Koʻcha uchi va chorraha meʼyori qayerdan */
  private kochaBand(b: string): string { return this.normSet() === 'UZ' ? `ShNQ 2.07.06-24, ${b}` : this.normSet() === 'UA' ? 'ДБН Б.2.2-12:2019, п. 6.1.20, 15.3.6' : tr('andoza (ShNQ 2.07.06-24 asosida)'); }
  private tekOch = false;
  /** qatorni takror bosish — keyingi joy */
  private tekNav: Record<string, number> = {};
  /** Tekshiruv — bitta qator: nechta kamchilik bor va «Hammasini tuzatish». Ochilsa — har turi alohida, bosilsa oʻsha joy koʻrsatiladi. Kamchilik boʻlmasa qator ham yoʻq */
  private kochaTek(body: HTMLElement): void {
    const issues = this.scene.roundIssues;
    const K = this.kamchilik(), doc = this.store.doc, soni = issues.length + K.ula.length + K.berk.length + K.uzun.length + K.ochiq.length + K.qab.length; if (!soni) return;
    const band = (b: string): string => this.kochaBand(b);
    const qator = (id: string, nom: string, title: string, joy: (() => void)[], tuzat?: { id: string; nom: string; fn: () => void }): HTMLElement | string => !joy.length ? '' : h('div', { class: 'li', id },
      h('button', { type: 'button', class: 'k kq-b', title, onclick: () => { const i = ((this.tekNav[id] ?? -1) + 1) % joy.length; this.tekNav[id] = i; joy[i](); } }, nom), h('span', { class: 'num' }, String(joy.length)),
      tuzat ? h('button', { type: 'button', class: 'btn btn-sm', id: tuzat.id, onclick: tuzat.fn }, tuzat.nom) : '');
    const bor = (id: string): boolean => this.tugunlar().some(n => n.id === id), nuqta = (p: XY, q?: XY) => (): void => { this.scene.frameView(p[0], p[1], 130); this.scene.setIssues(doc, { pts: [p], ...(q ? { need: { segs: [[p, q]] } } : {}) }); };
    body.append(h('div', { class: 'kq-x', id: 'uchKq' },
      h('div', { class: 'kq-r' }, h('button', { type: 'button', class: 'k kq-b', id: 'uchOch', 'aria-expanded': this.tekOch, onclick: () => { this.tekOch = !this.tekOch; this.renderPanel(); } }, h('i', { class: K.qab.length || issues.length ? 'kq-i bad' : 'kq-i' }), tf('${n} ta kamchilik', { n: soni }), svgIcon(IC.chevDown)),
        K.ula.length + K.berk.length ? h('button', { type: 'button', class: 'btn btn-sm', id: 'kochaTuzat', title: tr('Uchlar yaqin yoʻlga ulanadi, qolgan berk uchlarga aylana qoʻyiladi'), onclick: () => this.kochaTuzat() }, tr('Hammasini tuzatish')) : ''),
      this.tekOch ? h('div', { class: 'group', id: 'deadEnds' },
        ...Object.entries(roundInfo[getLang()].issue).map(([key, title]) => qator('tekRound-' + key, title, title,
          issues.filter(u => u.reason === key).map(u => () => {
            const n = this.tugunlar().find(n => n.t === 'jn' && n.round?.id === u.id);
            if (n) this.tugunKorsat(n.id);
          }))),
        qator('tekBerk', tr('Burilish joyi yoʻq'), band('57'), K.berk.map(n => () => this.tugunKorsat(n.id)), { id: 'berkTuzat', nom: tr('Aylana'), fn: () => this.kochaTuzat('berk') }),
        qator('tekUla', tr('Yoʻlga yetmagan uch'), tr('Uchi yoʻlga yetmay qolgan koʻchalarni davom ettirib, 40 m gacha yaqin yoʻl oʻqiga ulaydi'), K.ula.map(u => () => { const id = `u:${u.sid}:${u.end}`; if (bor(id)) this.tugunKorsat(id); else nuqta(u.p, u.q)(); }), { id: 'connEnds', nom: tr('Ulash'), fn: () => this.kochaTuzat('ula') }),
        qator('looseEnds', tr('Tashqi yoʻlga ulanmagan uch'), tr('Koʻcha uchastka chegarasida tugaydi, 40 m ichida yoʻl yoʻq — kirish koʻchasini chizing.'), K.ochiq.map(p => nuqta(p))),
        qator('tekUzun', tr('150 m dan uzun berk koʻcha'), band('106'), K.uzun.map(n => () => this.tugunKorsat(n.id))),
        qator('streetQab', tr('Qabristondan oʻtadigan koʻcha'), tr('Koʻcha oʻqini qabriston chegarasidan tashqariga suring.'), K.qab.map(id => () => this.pickStreet(id)))) : ''));
  }
  /** Bitta bosishda: uchlar yaqin yoʻlga ulanadi, shundan keyin ham berk qolganlariga aylana (R 15 m) qoʻyiladi — tarixda bitta qadam */
  private kochaTuzat(nima?: 'ula' | 'berk'): void {
    const prev = this.plan(), K = this.kamchilik(), ulanadi = new Set(K.ula.map(u => `u:${u.sid}:${u.end}`)); let ul = 0, bur = 0;
    this.scene.setIssues(this.store.doc, null); this.tekNav = {};
    this.run(() => this.store.batch(() => {
      if (nima !== 'berk' && K.ula.length) { const r = this.streetEndPatches(this.store.doc, (sid, end) => ulanadi.has(`u:${sid}:${end}`)); ul = r.n; if (r.patches.length) this.store.dispatch({ type: 'updateStreets', patches: r.patches }); }
      if (nima === 'ula') return;
      const by = new Map<string, Street['ends']>(), d = this.store.doc;
      for (const e of deadEnds(d)) if (!e.has && !ulanadi.has(`u:${e.sid}:${e.end}`)) { by.set(e.sid, { ...(by.get(e.sid) ?? d.streets.find(s => s.id === e.sid)?.ends), [e.end]: 'aylana' }); bur++; }
      if (by.size) this.store.dispatch({ type: 'updateStreets', patches: [...by].map(([id, ends]) => ({ id, patch: { ends } })) });
    }));
    if (ul) this.regenAfterStreets(prev); this.renderPanel();
    toast([ul ? tf('${n} ta uch mavjud yoʻllarga ulandi', { n: ul }) : '', bur ? tf('${n} ta berk uchga burilish maydonchasi qoʻyildi', { n: bur }) : '', tr('Qaytarish — Ctrl+Z')].filter(Boolean).join(' · '));
  }

  /** 02.12: loyiha koʻchalari va shahar bosh rejasi qizil chiziqlari — koridor kengligi, profil, chetlari chiqqan uzunlik */
  private redLinePanel(body: HTMLElement): void {
    const cs = this.corridors(); if (!cs.length) return;
    const doc = this.store.doc, fr = frame(doc.origin), rows: HTMLElement[] = [];
    doc.streets.forEach((st, k) => {
      const W = profileWidth(profileById(st.profile)), f = streetFit(st.axis.map(fr.toLocal), W, cs);
      if (f.inside < Math.min(5, f.len * 0.1)) { rows.push(h('div', { class: 'li', 'data-rl': st.id }, h('span', { class: 'k' }, `${k + 1}. ${tr('koʻcha')}`, h('span', { class: 'sub' }, tr('Shahar bosh rejasi koridoridan tashqarida'))), h('span', { class: 'chip', 'data-s': 'review' }, '—'))); return; }
      const bad = f.edgeOut > 1;
      rows.push(h('div', { class: 'li', 'data-rl': st.id },
        h('span', { class: 'k' }, `${k + 1}. ${tr('koʻcha')}`, h('span', { class: 'sub' }, `${f.wMed != null ? tf('koridor ≈ ${n} m', { n: fmt(f.wMed, 0) }) : tr('koridor')} · ${tf('profil ${n} m', { n: fmt(W, 0) })}${bad ? ` · ${tf('qizil chiziqdan chiqadi: ${n} m', { n: fmt(f.edgeOut, 0) })}` : ''}`)),
        bad ? h('button', { class: 'btn btn-sm btn-ghost', 'data-rlshow': st.id, onclick: () => this.scene.setIssues(this.store.doc, { pts: f.out }) }, tr('Koʻrsatish')) : '',
        h('span', { class: bad ? 'chip warn' : 'chip ok', 'data-s': bad ? 'review' : 'pass' }, bad ? '!' : '✓')));
    });
    const chiq = rows.filter(r => r.querySelector('[data-s=review]')).length;
    body.append(h('details', { class: 'gen-more kq', id: 'rlKq' }, h('summary', {}, h('span', {}, tr('Shahar bosh rejasi qizil chiziqlari')), rows.length ? h('span', { class: chiq ? 'chip warn' : 'chip ok' }, chiq ? String(chiq) : '✓') : ''),
      rows.length ? h('div', { class: 'group', id: 'rlList' }, ...rows) : '',
      h('span', { class: 't-small', id: 'rlNote' }, tr('Chizishda oʻq qizil chiziq koridori oʻrtasiga tortiladi (Shift — tortmasdan). Maʼlumot uchun: bu rasmiy koʻchirma emas.'))));
  }

  /** 11.12: uchastkadagilari «Mavjud koʻchalar» kartasida qaytariladi (Saqlash) — bu tugma faqat uchastkadan tashqarida olib tashlanganlar uchun */
  private yolQaytar(body: HTMLElement): void {
    const doc = this.store.doc, inCard = new Set(this.mkRows().flatMap(r => r.ids)), extra = (doc.removedRoads ?? []).filter(id => !inCard.has(id));
    if (extra.length) body.append(h('button', { class: 'btn btn-block btn-sm', id: 'restoreRoads', onclick: () => { const x = new Set(extra); this.run(() => this.store.dispatch({ type: 'setRemovedRoads', ids: (this.store.doc.removedRoads ?? []).filter(id => !x.has(id)) })); } }, tf('Olib tashlangan yoʻllarni qaytarish (${n})', { n: extra.length })));
  }
  /** Koʻchalar roʻyxati: har koʻcha — bitta qator; tanlangani oʻz oʻrnida ✂ va ✕ bilan. Kesim sahnadagi lentada; u yopiq boʻlsa — shu yerda */
  private kochaRoyxat(body: HTMLElement, fr: ReturnType<typeof frame>, drawing: boolean, lentada: boolean): void {
    const doc = this.store.doc;
    if (!doc.streets.length) { if (!drawing) body.append(h('div', { class: 'note' }, tr('Koʻchalar yoʻq. Uchastkani kesib oʻtadigan oʻqni chizing — kvartallar avtomatik hosil boʻladi.'))); return; }
    const len = (a: XY[]) => a.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - a[i][0], p[1] - a[i][1]), 0), d = this.last?.d, kes = this.kesilmoqda();
    const box = h('div', { class: 'group', role: 'listbox', 'aria-label': tr('Koʻchalar') }), items: LLItem[] = doc.streets.map((st, k) => {
      const p = profileById(st.profile), sel = !drawing && st.id === this.selStreet;
      return { group: p.id, groupLabel: `${p.name} · ${eniM(p)}`, text: `${k + 1} ${p.name}`, sel, nodes: [h('div', { class: 'li', role: 'option', 'aria-selected': sel, 'data-sid': st.id },
        h('span', { class: 'k', style: 'cursor:pointer', onclick: () => this.pickStreet(sel ? null : st.id) }, h('span', { class: 'st-nom' }, `${k + 1}. ${p.name} · ${eniM(p)}`), h('span', { class: 'sub' }, `${fmt(len(st.axis.map(fr.toLocal)))} m${st.osm != null ? ' · OSM' : ''}`)),
        sel ? h('button', { class: 'btn icon-btn btn-sm btn-ghost', id: 'roadCut', 'aria-pressed': kes, title: tr(kes ? 'Bekor' : 'Oraliqni olib tashlash'), 'aria-label': tr(kes ? 'Bekor' : 'Oraliqni olib tashlash'), onclick: () => this.kesish() }, svgIcon(QAYCHI)) : '',
        h('button', { class: 'btn icon-btn btn-sm btn-ghost rowdel', title: tr('Oʻchirish'), 'aria-label': tr('Koʻchani oʻchirish'), onclick: () => this.run(() => this.store.dispatch({ type: 'removeStreet', id: st.id })) }, svgIcon(IC.x))),
        ...(sel && !lentada ? [this.kochaAmal(st, p)] : [])] };
    });
    const q = longList(box, items, this.ll.st, () => this.renderPanel(), { id: 'stList' }), sel = !drawing && doc.streets.some(x => x.id === this.selStreet);
    body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Koʻchalar')), d ? h('span', { id: 'stArea' }, `${fmt(d.streetArea / 1e4, 2)} ga · ${fmt(d.siteHa ? d.streetArea / 1e4 / d.siteHa * 100 : 0, 0)} %`) : ''), ...(q ? [q, box] : [box]),
      sel ? h('span', { class: 't-small', id: 'stEditHint' }, tr('Nuqtalarni sudrang · oraliq nuqta — burilish · 2× bosish — oʻchirish · Delete — oʻchirish')) : h('span', { class: 't-small' }, tr('Koʻcha uchini yoki chorrahani bosing — burilish joyi, aylanma')));
  }
  /** Lenta yopiq (yopilgan yoki ekranda joy yetmaydi): kesim, meʼyor va Koʻchasoz — roʻyxatdagi qator ostida */
  private kochaAmal(st: Street, p: Profile): HTMLElement {
    const iss = checkProfile(p), k = this.store.doc.streets.indexOf(st);
    return h('div', { class: 'st-d' },
      profilKarta(p, { yorliq: tf('Koʻcha ${n}', { n: k + 1 }), tanla: () => this.profOch('st'), katta: () => { if (this.lentaMaydon()) { this.lentaTanla(null); this.lentaTanla(st); this.renderPanel(); } else this.openSection(p); } }),
      h('div', { class: iss.length ? 'st-n bad' : 'st-n', id: 'stNorm', title: this.profSrc(CATS[p.cat].clause) }, h('i'), h('div', {}, h('b', {}, CATS[p.cat].name), ...(iss.length ? iss.map(x => h('span', {}, `${x.what}: ${x.value} — ${tr('meʼyor')} ${x.norm}`)) : [h('span', {}, tr(this.normSet() === 'UZ' ? 'Meʼyorga mos.' : 'Andozaga mos'))]))),
      h('button', { class: 'btn btn-block', id: 'stKs', 'data-svc': 'ks', title: tr('Koʻchasoz: kesim muharriri — Dizayn-kod zonalari, muhandislik tarmoqlari, reja, aksonometriya, albom varagʻi'), onclick: () => this.openKsWin(st, p, k) },
        h('i', { class: 'bl' }), tr('Koʻchasozda tahrirlash')));
  }

  /** 05.12 (egasi): toʻliq Koʻchasozda loyiha koʻchasi profili tahrirlanib «Master rejaga qoʻllash» bosilgan boʻlsa — shu yerda qoʻllanadi
   *  (Koʻchasoz oynasidagi «Shu profildagi barcha koʻchalar» bilan bir xil yoʻl: applyProfile, qayta generatsiya, xabar) */
  private consumeKs(): void {
    const list = takeKs(this.store.doc.id); if (!list.length) return;
    const prev = this.plan(); let n = 0;
    this.run(() => this.store.batch(() => { for (const q of list) {
      const doc = this.store.doc, same = doc.streets.filter(s => s.profile === q.base).map(s => s.id), streets = q.streets.filter(id => same.includes(id)); if (!streets.length) continue;
      const pb = profileById(q.base), base = q.nom ? { ...pb, name: q.nom } : pb, t = scopeTarget({ base, label: base.name, street: streets[0], same, isUser: !!doc.profiles?.some(x => x.id === base.id) }, 'all');
      const prof = ksToProfile(q, base, t.id, t.name);
      this.store.dispatch({ type: 'applyProfile', profile: { ...prof }, streets }); n += streets.length;
      zanjirYoz(doc.id, { tur: 'kocha_profil', dan: 'ks', ga: 'mr', nom: t.name, obj: streets[0], payload: prof });
    } }));
    if (n) { this.regenAfterStreets(prev); this.renderPanel(); toast(tf('Koʻchasozdan: koʻcha profili qoʻllandi — ${n} ta koʻcha', { n })); }
  }
  /** 05.12 (sinov 11): Joyshunosda (loyiha ichidan) «Master rejaga» bosilgan uchastka — shu yerda qoʻllanadi (Ctrl+Z bilan qaytariladi) */
  private consumeJoySite(): void {
    const ring = takeSite(this.store.doc.id); if (!ring) return;
    const had = !!this.store.doc.site?.rings[0]?.length;
    zanjirYoz(this.store.doc.id, { tur: 'uchastka', dan: 'joy', ga: 'mr', nom: 'Uchastka', payload: ring });
    this.run(() => this.store.dispatch({ type: 'setSite', rings: [ring] }));
    toast(tr(had ? 'Joyshunosdan: uchastka chegarasi almashtirildi (Ctrl+Z — qaytarish)' : 'Joyshunosdan: uchastka chegarasi qoʻyildi'));
  }
  /** Koʻchasoz oynasi (MR ichida): tahrirlangan kesim loyiha profili boʻlib qaytadi va koʻcha(lar)ga beriladi — bitta qadam */
  private openKsWin(st: Street, p: Profile, k: number, from?: KsWinOpts['from']): void {
    this.lenta?.hozir(); const doc = this.store.doc, same = doc.streets.filter(x => x.profile === st.profile).map(x => x.id);
    zanjirYoz(doc.id, { tur: 'kocha_profil', dan: 'mr', ga: 'ks', nom: `${tf('Koʻcha ${n}', { n: k + 1 })} · ${p.name}`, obj: st.id, payload: p });
    openKsWindow({ from, base: p, label: tf('Koʻcha ${n}', { n: k + 1 }), street: st.id, same, isUser: !!doc.profiles?.some(x => x.id === p.id), intl: this.normSet() !== 'UZ', norms: this.normSet(), name: `${doc.name} · ${p.name}`,
      onApply: (np, streets, scope) => {
        const prev = this.plan();
        zanjirYoz(doc.id, { tur: 'kocha_profil', dan: 'ks', ga: 'mr', nom: np.name, obj: scope === 'tpl' ? np.id : st.id, payload: np });
        this.run(() => this.store.dispatch({ type: 'applyProfile', profile: np, streets }));
        if (streets.length) this.regenAfterStreets(prev);
        if (scope === 'tpl') this.profile = np.id;
        this.renderPanel();
        toast(scope === 'tpl' ? tf('«${name}» andozalarga qoʻshildi', { name: np.name }) : tf('Koʻcha profili qoʻllandi: ${n} ta koʻcha', { n: streets.length }));
      } });
  }

  /** 12.11: koʻcha kesimlari (A–A …): roʻyxat, qoʻyish (sahnada koʻcha ustini bosish), oʻchirish — «Koʻcha profili» varaqlari shulardan */
  /** 13.11 (egasi): master reja kesimi va fasadi atrof bilan — chiziq A→B (koʻrinadigan tomon — chapda), varaq oʻzi qoʻshiladi */
  private addSection(a: XY, b: XY): void {
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 10) { toast(tr('Chiziq juda qisqa — kamida 10 m')); return; }
    const d = this.store.doc, fr = frame(d.origin), label = nextSecLabel(d);
    this.run(() => this.store.dispatch({ type: 'setSections', sections: [...(d.sections ?? []), { id: uid('sec_'), a: fr.toGeo(a), b: fr.toGeo(b), label, look: 1, depth: 200 }] }));
    this.renderPanel(); toast(tf('Kesim ${l}–${l} qoʻyildi — Varaqlarda «Kesim va fasad ${l}–${l}»', { l: label }));
  }
  private secCard(body: HTMLElement): void {
    const doc = this.store.doc, list = doc.sections ?? [], fr = frame(doc.origin);
    const upd = (id: string, patch: Partial<SiteSection>) => this.run(() => this.store.dispatch({ type: 'setSections', sections: list.map(x => x.id === id ? { ...x, ...patch } : x) }));
    const on = this.tool instanceof SectionLineTool;
    const draw = () => on ? this.setTool(null) : this.setTool(new SectionLineTool(this.scene, (a, b) => { this.setTool(null); this.addSection(a, b); }));
    // 22.12: koʻchalar qadamidagi «Kesim chizigʻi» bilan bir xil — bitta qator, oʻng chetida «+»
    body.append(h('div', { class: 'group', id: 'secCard' },
      h('div', { class: 'li kq-r' }, h('span', { class: 'k' }, tr('Kesim va fasad'), h('span', { class: 'sub' }, tr('Chiziq istalgan joydan: kesilgan binolar — qora, ortidagi loyiha va atrof binolari — fasad. Koʻcha boʻylab qoʻysangiz — koʻcha fasadi.'))),
        h('button', { type: 'button', class: 'ib sm', id: 'secAdd', 'aria-pressed': on, title: tr(on ? 'Bekor' : 'Chiziq chizish'), 'aria-label': tr(on ? 'Bekor' : 'Chiziq chizish'), onclick: draw }, svgIcon(on ? IC.x : IC.plus))),
      ...list.map(c => { const L = Math.hypot(...(([p, q]) => [q[0] - p[0], q[1] - p[1]] as [number, number])([fr.toLocal(c.a), fr.toLocal(c.b)]));
        return h('div', { class: 'li', 'data-sec': c.id, style: 'flex-wrap:wrap;gap:6px' }, h('span', { class: 'cutlbl' }, c.label), h('span', { class: 'k' }, `${c.label}–${c.label} · ${fmt(L, 0)} m`),
          h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Fasad chuqurligi') }, ...[100, 200, 400].map(v => h('button', { 'data-secdepth': v, 'aria-pressed': c.depth === v, onclick: () => upd(c.id, { depth: v }) }, `${v} m`))),
          h('button', { class: 'btn icon-btn btn-sm btn-ghost', 'data-secflip': c.id, 'aria-label': tr('Koʻrish tomonini almashtirish'), title: tr('Koʻrish tomonini almashtirish'), onclick: () => upd(c.id, { look: c.look === 1 ? -1 : 1 }) }, svgIcon('<path d="M7 7h11l-3-3M17 17H6l3 3"/>')),
          h('button', { class: 'btn icon-btn btn-sm btn-ghost', 'aria-label': tr('Kesimni oʻchirish'), title: tr('Oʻchirish'), onclick: () => this.run(() => this.store.dispatch({ type: 'setSections', sections: list.filter(x => x.id !== c.id) })) }, svgIcon(IC.x))); })));
  }
  private kesimQosh(street: string, t: number): void {
    const d = this.store.doc, label = nextCutLabel(d);
    this.run(() => this.store.dispatch({ type: 'setCuts', cuts: [...(d.cuts ?? []), { id: uid('cut_'), street, t: Math.round(t * 10) / 10, label }] }));
    toast(tf('Kesim ${l}–${l} qoʻyildi — Varaqlarda «Koʻcha profili ${l}–${l}»', { l: label }));
  }
  private kesimOl(id: string): void { this.run(() => this.store.dispatch({ type: 'setCuts', cuts: (this.store.doc.cuts ?? []).filter(x => x.id !== id) })); }
  private cutCard(body: HTMLElement): void {
    const doc = this.store.doc, cuts = doc.cuts ?? [], sid = this.selStreet, on = this.tool instanceof ClickTool && (this.tool as ClickTool).hint === tr('Koʻcha ustini bosing — kesim chizigʻi shu joyga qoʻyiladi · Esc — bekor'), sno = (id: string) => doc.streets.findIndex(x => x.id === id) + 1;
    const place = () => on ? this.setTool(null) : this.setTool(new ClickTool(tr('Koʻcha ustini bosing — kesim chizigʻi shu joyga qoʻyiladi · Esc — bekor'), xy => {
      const d = this.store.doc, fr = frame(d.origin);
      // avval tanlangan koʻcha, boʻlmasa — eng yaqini (qizil chiziqlar ichida)
      const cand = d.streets.map(x => { const pr = project(x.axis.map(q => fr.toLocal(q) as XY), xy); return { x, ...pr, half: profileWidth(profileById(x.profile)) / 2 }; }).filter(c => c.d <= c.half + 2);
      const hit = cand.find(c => c.x.id === sid) ?? cand.sort((a, b) => a.d - b.d)[0];
      if (!hit) { toast(tr('Koʻcha ustini bosing')); return; }
      this.kesimQosh(hit.x.id, hit.t); this.setTool(null);
    }));
    body.append(h('div', { class: 'kq-r', id: 'cutCard' }, h('span', { class: 'k' }, tr('Kesim chizigʻi')),
      ...cuts.map(c => h('span', { class: 'kq-c', 'data-cut': c.id, title: `${tr('Koʻcha')} ${sno(c.street)}, ${fmt(c.t, 0)} m` }, `${c.label}–${c.label}`,
        h('button', { type: 'button', 'aria-label': `${tr('Kesimni oʻchirish')}: ${c.label}–${c.label}`, title: tr('Oʻchirish'), onclick: () => this.kesimOl(c.id) }, svgIcon(IC.x)))),
      h('button', { type: 'button', class: 'ib sm', id: 'cutAdd', 'aria-pressed': on, title: tr(on ? 'Bekor' : 'Kesim chizigʻini qoʻyish'), 'aria-label': tr(on ? 'Bekor' : 'Kesim chizigʻini qoʻyish'), onclick: place }, svgIcon(on ? IC.x : IC.plus))),
      h('span', { class: 't-small' }, tr('Sahnada koʻcha ustini bosing — Varaqlarda «Koʻcha profili A–A» paydo boʻladi.')));
  }

  /** at — koʻchaning sahnada bosilgan joyi (roʻyxatdan tanlansa — yoʻq) */
  private pickStreet(id: string | null, at?: XY): void { if (id !== this.selStreet) this.selVtx = null; this.tugId = null; this.selStreet = id; this.scene.selectStreet(id); const st = this.store.doc.streets.find(x => x.id === id); if (st) { this.profile = st.profile; if (this.kochaTab === 'tor' || this.profKim !== 'st') this.kochaTab = 'chiz'; } this.lentaTanla(st ?? null, at); this.renderPanel(); }

  /* ---------- 22.12: koʻcha lentasi (ui/kochalenta.ts) — koʻcha bosilsa, kesimi oʻsha joyda ochiladi va shu yerning oʻzida tahrirlanadi ---------- */
  private lenta: KochaLenta | null = null;
  /** at — sim bogʻlanadigan nuqta (oʻqda, mahalliy); oila — ochilganda shu profilda boʻlgan koʻchalar; tes — kesim ekranga nisbatan teskari; m — bosilgan joy */
  private lentaQ: { id: string; at: XY; oila: string[]; tes: boolean; m?: number; yopiq?: boolean } | null = null;
  private lentaTanla(st: Street | null, at?: XY): void {
    if (!st) { this.lentaQ = null; return; }
    const doc = this.store.doc, fr = frame(doc.origin), ax = st.axis.map(q => fr.toLocal(q) as XY), W = profileWidth(profileById(st.profile)), b = this.el.scene.getBoundingClientRect();
    const ekran = (p: XY) => { const q = this.scene.toScreen(p[0], p[1], this.scene.H(p[0], p[1]) + 0.4); return [q.x - b.left, q.y - b.top]; };
    let n: { p: XY; u: XY; d: number } = { p: ax[0], u: [1, 0], d: 0 }, bd = Infinity;
    if (at) {
      for (let i = 1; i < ax.length; i++) { const a = ax[i - 1], c = ax[i], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 1e-6) continue; const u: XY = [(c[0] - a[0]) / L, (c[1] - a[1]) / L], t = Math.max(0, Math.min(L, (at[0] - a[0]) * u[0] + (at[1] - a[1]) * u[1])), p: XY = [a[0] + u[0] * t, a[1] + u[1] * t], dd = Math.hypot(at[0] - p[0], at[1] - p[1]); if (dd < bd) { bd = dd; n = { p, u, d: (at[1] - a[1]) * u[0] - (at[0] - a[0]) * u[1] }; } }
    } else {   // roʻyxatdan: oʻqning ekranda boʻsh joy oʻrtasiga eng yaqin nuqtasi
      const q = this.lentaMaydon() ?? { x0: 0, y0: 0, x1: b.width, y1: b.height }, cx = (q.x0 + q.x1) / 2, cy = q.y0 * .3 + q.y1 * .7;
      for (let i = 1; i < ax.length; i++) { const a = ax[i - 1], c = ax[i], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; for (let k = 0; k <= 12; k++) { const p: XY = [a[0] + (c[0] - a[0]) * k / 12, a[1] + (c[1] - a[1]) * k / 12], e = ekran(p), dd = Math.hypot(e[0] - cx, e[1] - cy); if (dd < bd) { bd = dd; n = { p, u: [(c[0] - a[0]) / L, (c[1] - a[1]) / L], d: 0 }; } } }
    }
    const m = at ? W / 2 + n.d : undefined, q = this.lentaQ;
    if (q?.id === st.id && !q.yopiq && this.lenta) { if (at) { q.at = n.p; this.lenta.bosildi(m!); this.lenta.kuzat(); } return; }
    const e0 = ekran(n.p), e1 = ekran([n.p[0] - n.u[1] * 10, n.p[1] + n.u[0] * 10]);
    this.lentaQ = { id: st.id, at: n.p, oila: doc.streets.filter(x => x.profile === st.profile).map(x => x.id), tes: e1[0] - e0[0] < -.26 * Math.hypot(e1[0] - e0[0], e1[1] - e0[1]), m };
  }
  /** Boʻsh joy lentaga yetmasa (telefon) — null: tahrir yon panelda qoladi */
  private lentaMaydon(): Quti | null { const q = this.boshJoy(); return q.x1 - q.x0 >= 440 && q.y1 - q.y0 >= 236 ? q : null; }
  /** Sahnaning panel, xarita tugmalari va asboblar qatoridan boʻsh joyi; enli — xarita tugmalari ostidan butun kenglik (kichik karta uchun); xk — xarita tugmalari yonida shuncha joy qolsa, oyna ularning chap tomonida turadi */
  private boshJoy(enli = false, xk = 560): Quti {
    const B = this.el.scene.getBoundingClientRect(), r = (s: string) => { const b = this.root.querySelector<HTMLElement>(s)?.getBoundingClientRect(); return b && b.width > 1 && b.height > 1 ? b : null; };
    const chap = Math.max(B.left, r('.rail')?.right ?? 0, this.panelOpen ? r('.panel.sp')?.right ?? 0 : 0), mc = r('.mapctl');
    let x1 = B.width - 14, y0 = Math.max(B.top, r('.top')?.bottom ?? 0) - B.top + 12; const x0 = chap - B.left + 14, y1 = Math.min(B.height, ...['.tb', '.kpibar', '.lblbar', '.hint'].map(q => r(q)?.top ?? Infinity).map(v => v - B.top)) - 12;
    if (mc) { if (!enli && mc.left - B.left - 10 - x0 >= xk) x1 = mc.left - B.left - 10; else y0 = mc.bottom - B.top + 10; }
    return { x0, y0, x1, y1 };
  }
  /** Lentasi ochiq turishi kerak boʻlgan koʻcha; yoʻq boʻlsa (yopilgan, joy yetmaydi) — kesim yon paneldagi kartada */
  private lentaKocha(): Street | undefined {
    const q = this.lentaQ;
    return q && !q.yopiq && this.step.id === 'kocha' && this.selStreet === q.id && !this.tool && !this.sahna && !this.sframe && !this.world.open && this.lentaMaydon() ? this.store.doc.streets.find(x => x.id === q.id) : undefined;
  }
  /** panel qaysi holat bilan chizilgan: lenta ochiqmi (karta yon panelda yoki sahnada — ikkalasida emas) */
  private lentaPan = false;
  private lentaSync(): void {
    const doc = this.store.doc, q = this.lentaQ, st = this.lentaKocha();
    if (this.step.id === 'kocha' && this.lentaPan !== !!st) { this.renderPanel(); return; }
    if (!q || !st) {
      if (this.lenta) { this.lenta.yopil(); this.lenta = null; if (this.regenPrev && !this.regenTimer) this.regenAfterStreets(this.regenPrev); }
      return;
    }
    if (!this.lenta) { void import('./kochalenta').then(m => { if (this.lentaQ !== q) return; this.lenta ??= new m.KochaLenta(this.lentaUy()); this.lentaSync(); }); return; }
    this.lenta.koz({ id: st.id, nom: tf('Koʻcha ${n}', { n: doc.streets.indexOf(st) + 1 }), profil: profileById(st.profile), oila: this.lentaOila(st).length, xorij: this.normSet() !== 'UZ', tes: q.tes, bosildi: q.m, yol: st.axis.join(';') });
    this.lenta.yashir(!!this.kartaHol());   // bir vaqtda bitta karta: nuqta yoki tugun kartasi ochiq — lenta kutib turadi
  }
  /** «Hammasi»: hozir shu profilda turgan koʻchalar va lenta ochilganda birga boʻlganlari */
  private lentaOila(st: Street): string[] { const o = new Set(this.lentaQ?.oila); return this.store.doc.streets.filter(x => x.profile === st.profile || o.has(x.id)).map(x => x.id); }
  private lentaUy(): LentaUy {
    const kocha = (): Street | undefined => this.store.doc.streets.find(x => x.id === this.lentaQ?.id), W = (): DOMRect => this.el.scene.getBoundingClientRect();
    const oqi = (): XY[] => { const st = kocha(), fr = frame(this.store.doc.origin); return st ? st.axis.map(p => fr.toLocal(p) as XY) : []; };
    const ekran = (): { x: number; y: number } | null => { const a = this.lentaQ?.at, o = oqi(); if (!a || o.length < 2) return null; const p = along(o, project(o, a).t).at; return this.scene.toScreen(p[0], p[1], this.scene.H(p[0], p[1]) + 0.4); };   // oʻq surilsa — nuqta ham oʻqda qoladi
    return {
      sahna: this.el.scene,
      norm: () => this.normSet(),
      maydon: () => this.lentaMaydon() ?? { x0: 0, y0: 0, x1: W().width, y1: W().height },
      nuqta: () => { const s = ekran(), b = W(); if (!s) return null; const x = s.x - b.left, y = s.y - b.top; return x < 0 || y < 0 || x > b.width || y > b.height ? null : [x, y]; },
      iz: () => {
        const b = W(), o = oqi(), px = (l: XY[]): [number, number][] => this.scene.chiziqEkran(l).map(p => [p.x - b.left, p.y - b.top]);
        return { oq: px(o), tut: [...o, ...o.slice(1).map((p, i): XY => [(p[0] + o[i][0]) / 2, (p[1] + o[i][1]) / 2])].flatMap(p => px([p])) };
      },
      reja: (z, yon, toliq, hammasi) => {
        const st = kocha(); if (!z || !st) { this.scene.setLenta([], [], -1, false); return; }
        const doc = this.store.doc, fr = frame(doc.origin), ids = new Set(hammasi ? this.lentaOila(st) : [st.id]);
        this.scene.setLenta(doc.streets.filter(q => ids.has(q.id)).map(q => q.axis.map(p => fr.toLocal(p) as XY)), z, yon, toliq);
      },
      yoz: (id, ks, hammasi, kalit) => {
        const doc = this.store.doc, st = doc.streets.find(x => x.id === id); if (!st) return;
        const base = profileById(st.profile), same = doc.streets.filter(x => x.profile === st.profile).map(x => x.id), prev = this.plan();
        const t = scopeTarget({ base, label: tf('Koʻcha ${n}', { n: doc.streets.indexOf(st) + 1 }), street: id, same, isUser: !!doc.profiles?.some(x => x.id === base.id) }, hammasi ? 'all' : 'one');
        // «— Koʻcha N» profili hammasiga berilsa — nomi umumiy boʻladi
        const oz = hammasi ? doc.streets.map((_, k) => ` — ${tf('Koʻcha ${n}', { n: k + 1 })}`).find(q => t.name.endsWith(q)) : undefined, nom = oz ? `${t.name.slice(0, -oz.length)} · ${tr('Koʻchasoz')}` : t.name;
        this.run(() => this.store.dispatch({ type: 'applyProfile', profile: ksToProfile(ks, base, t.id, nom), streets: hammasi ? this.lentaOila(st) : t.streets }, kalit));
        this.regenAfterStreets(prev, 1300, true);
      },
      sur: (dx, dy) => { const s = ekran(); if (s) this.scene.surEkran(s.x, s.y, dx, dy); },
      andoza: () => this.profOch('st'),
      kochasoz: () => { const st = kocha(); if (st) this.openKsWin(st, profileById(st.profile), this.store.doc.streets.indexOf(st)); },
      yop: () => { if (this.lentaQ) this.lentaQ.yopiq = true; this.lentaSync(); },
      kesim: () => { const doc = this.store.doc, id = this.lentaQ?.id; return { bor: (doc.cuts ?? []).filter(c => c.street === id).map(c => ({ id: c.id, nom: c.label })), yangi: nextCutLabel(doc) }; },
      kesimQoy: () => { const st = kocha(), a = this.lentaQ?.at, o = oqi(); if (st && a && o.length > 1) this.kesimQosh(st.id, cutPlace(this.store.doc, st.id, project(o, a).t)); },
      kesimOl: id => this.kesimOl(id),
    };
  }

  /* ---------- 22.12: koʻcha tugunlari (ui/kochatugun.ts) — burilish joyi, aylanma, nuqta amallari va mavjud koʻcha: hammasi sahnadagi oʻz joyida ---------- */
  private tugun: KochaTugun | null = null;
  /** kartasi ochiq tugun (core/streetends.streetNodes) */
  private tugId: string | null = null;
  private tugMemo: { k: unknown[]; v: StNode[] } | null = null;
  private tugunlar(): StNode[] {
    const d = this.store.doc, k = [d.streets, d.site, d.rounds, d.profiles, d.origin]; if (this.tugMemo?.k.every((x, i) => x === k[i])) return this.tugMemo.v;
    const v = streetNodes(d); this.tugMemo = { k, v }; return v;
  }
  private tugunFaol(): boolean { return this.step.id === 'kocha' && !this.tool && !this.sahna && !this.sframe && !this.world.open && this.mode !== 'pipette'; }
  /** Ochiq karta nima haqida: tanlangan nuqta (u tugun ham boʻlishi mumkin), tugun yoki mavjud koʻcha */
  private kartaHol(): { n?: StNode; v?: { i: number; pts: XY[] }; o?: NonNullable<Editor['osmPick']> } | null {
    if (!this.tugunFaol()) return null;
    const doc = this.store.doc, fr = frame(doc.origin), st = doc.streets.find(x => x.id === this.selStreet), i = this.selVtx;
    if (i != null && (st || this.osmPick)) {
      const pts = (st ? st.axis : this.osmPick!.pts).map(p => fr.toLocal(p) as XY), p = pts[i], chet = i === 0 || i === pts.length - 1;
      if (p) {
        const n = st && this.tugunlar().find(q => q.t === 'end' ? chet && q.id === `u:${st.id}:${i ? 'b' : 'a'}` : Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) < 3);
        if (n || !chet || pts.length > 2) return { n, v: { i, pts } };
      }
    }
    const n = this.tugId ? this.tugunlar().find(q => q.id === this.tugId) : undefined;
    return n ? { n } : this.osmPick ? { o: this.osmPick } : null;
  }
  private tugunOch(id: string): void {
    this.tugId = id; this.selVtx = null; if (this.osmPick) { this.osmPick = null; this.scene.setPreview([]); }
    this.syncHandles(); this.renderPanel();
  }
  /** Bir qadam orqaga: nuqta → (mavjud koʻchada) uning kartasi → yopiq */
  private tugunYop(): void {
    if (this.selVtx != null) this.selVtx = null; else if (this.tugId) this.tugId = null; else if (this.osmPick) { this.osmPick = null; this.scene.setPreview([]); }
    this.syncHandles(); this.renderPanel();
  }
  /** Tekshiruv qatoridan: sahna oʻsha uchga boradi va kartasi ochiladi */
  private tugunKorsat(id: string): void { const n = this.tugunlar().find(q => q.id === id); if (!n) return; if (this.selStreet) this.pickStreet(null); this.scene.frameView(n.p[0], n.p[1], 130); this.tugunOch(id); }
  private tugunSync(): void {
    if (!this.tugunFaol()) { this.tugun?.yopil(); return; }
    if (this.tugId && !this.tugunlar().some(n => n.id === this.tugId)) this.tugId = null;
    if (!this.tugun) { void import('./kochatugun').then(m => { if (!this.tugunFaol()) return; this.tugun ??= new m.KochaTugun(this.tugunUy()); this.tugun.yangila(); }); return; }
    this.tugun.yangila();
  }
  /** Tanlov qoʻyilsa shu joy qanday boʻladi (core/streetends.endShapes); boʻsh tanlov — hech narsa */
  private tugunShakl(n: StNode, k: string): EndShape | undefined {
    const doc = this.store.doc; if (!k) return undefined;
    if (n.t === 'end') { const st = doc.streets.find(s => s.id === n.sid); return st && endShapes({ ...doc, rounds: [], streets: [{ ...st, ends: { [n.end]: k as EndKind } }] })[0]; }
    return endShapes({ ...doc, rounds: [{ id: '', network: 1, at: frame(doc.origin).toGeo(n.p), r: ROUND[k as RoundKind].r, kind: k as RoundKind }] }).find(e => e.kind === 'halqa');
  }
  private tugunJoriy(n: StNode): string { return n.t === 'end' ? n.has ?? '' : n.round ? roundKind(n.round) : ''; }
  private tugunKarta(): Karta | null {
    const q = this.kartaHol(); if (!q) return null; const { n, v, o } = q, doc = this.store.doc, fr = frame(doc.origin), ua = this.normSet() === 'UA';
    if (o) {
      const L = o.pts.map(fr.toLocal).reduce((acc, p, i, a) => i ? acc + Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) : 0, 0);
      return { id: `osm:${o.id}:${o.part ?? 0}`, tur: 'osm', nom: o.name ? `«${o.name}»` : tr('Nomsiz koʻcha'), izoh: `${o.name ? `${this.mkKind(o.cls)} · ` : ''}${fmt(L)} m`, title: `OSM: ${o.cls} · ${tr('qatnov')} ~${fmt(o.w, 1)} m`,
        amal: [{ k: 'saqla', id: 'adoptOsm', nom: tr('Saqlash'), asosiy: true, title: tr('Mavjud koʻcha tanlangan profil bilan qayta loyihalanadi: OSM dagi koʻrinishi yashiriladi, qizil chiziqlar va kvartallar yangi kenglik boʻyicha hisoblanadi. Olib tashlansa — sahnada, kvartal chegarasida va chizmada boʻlmaydi.') },
          { k: 'ochir', id: 'rmOsmRoad', nom: tr('Oʻchirish') }, { k: 'kes', id: 'roadCut', nom: tr('Oraliqni olib tashlash'), belgi: QAYCHI }] };
    }
    const m = v?.pts.length ?? 0, i = v?.i ?? 0, vop = (k: VtxOp, nom: string): Amal => ({ k, nom: tr(nom) });
    const nuqta = !v ? undefined : i > 0 && i < m - 1 ? [vop('del', 'Nuqtani oʻchirish'), vop('cutHead', 'Boshidan shu nuqtagacha olib tashlash'), vop('cutTail', 'Shu nuqtadan oxirigacha olib tashlash'), vop('dropSeg', 'Keyingi kesmani olib tashlash'), vop('split', 'Shu nuqtada boʻlish')] : m > 2 ? [vop('del', 'Nuqtani oʻchirish')] : undefined;
    if (!n) return { id: `v:${this.selStreet ?? this.osmPick?.id}:${i}`, tur: 'nuqta', nom: tr('Oʻq nuqtasi'), izoh: `${i + 1} / ${m}`, nuqta };
    const circle = n.t === 'jn' ? n.round : undefined;
    const details = circle && endShapes(doc).find(e => e.network?.id === circle.id);
    const info = roundInfo[getLang()];
    const nis = (l: XY[]): Joy[] => l.map(p => [p[0] - n.p[0], p[1] - n.p[1]]), shakl = (k: string): Shakl | undefined => { const e = this.tugunShakl(n, k); return e && { tash: nis(e.outer), qat: nis(e.carriage), ...(e.island ? { orol: nis(e.island) } : {}), ...(e.paint ? { boyoq: true } : {}) }; };
    const T = (k: string, nom: string, olch?: string) => ({ k, nom: tr(nom), ...(olch ? { olch } : {}), shakl: shakl(k) }), ul = n.t === 'end' && n.dead ? this.kamchilik().uch.find(u => `u:${u.sid}:${u.end}` === n.id) : undefined;
    // rasmda — shu joyning oʻz koʻchalari: oʻqi, eni va qatnov qismi; avval tugunning oʻzinikilar (yurish yoʻnalishi shulardan)
    const R = 46, yollar: Yol[] = [], oz = new Set(n.t === 'end' ? [n.sid] : n.sids), gone = new Set([...doc.streets.map(s => s.osm), ...(doc.removedRoads ?? [])]);
    const yol = (l: XY[], w: number, qat: number): void => { for (const b of clipLine(nis(l) as XY[], -R, -R, R, R)) if (b.length > 1) yollar.push({ l: b, w, q: qat }); };
    for (const s of [...doc.streets].sort((a, b) => Number(oz.has(b.id)) - Number(oz.has(a.id)))) { const p = profileById(s.profile); yol(s.axis.map(fr.toLocal), profileWidth(p), p.parts.filter(x => x.k === 'qatnov').reduce((t, x) => t + x.w, 0)); }
    for (const r of this.ctxRoads()) if (!gone.has(r.id) && !MK_FOOT.test(r.cls)) yol(r.pts.map(fr.toLocal), r.w + 3, r.w);
    return n.t === 'end'
      ? { id: n.id + (v ? ':v' : ''), tur: 'uch', nom: tr('Burilish joyi'), izoh: n.dead ? tf('berk koʻcha · ${n} m', { n: fmt(n.len) }) : '', title: this.kochaBand('57, 106'), kalit: 'ek', joriy: this.tugunJoriy(n), yollar, nuqta,
          tanlov: [T('', 'Yoʻq'), T('aylana', 'Aylana', ua ? `R ${UA_DEAD.axisR} m` : 'R 15 m'), T('maydon', 'Maydoncha', ua ? `${UA_DEAD.sq} × ${UA_DEAD.sq} m` : '20 × 20 m'), ...(ua || n.has === 'T' ? [T('T', 'T simon', '12 × 4 m')] : [])],
          amal: ul ? [{ k: 'ula', id: 'uchUla', nom: tf('Yoʻlga ulash · ${n} m', { n: fmt(Math.hypot(ul.q[0] - ul.p[0], ul.q[1] - ul.p[1])) }) }] : undefined }
      : { id: n.id + (v ? ':v' : ''), tur: 'jn', nom: tr('Chorraha'),
          ...(details?.network?.width ? { izoh: 'Ø ' + fmt(2 * Math.hypot(details.outer[0][0]-details.at[0], details.outer[0][1]-details.at[1]), 1) + ' m' } : {}),
          ...(details?.network?.publicWay ? { transit: { value: details.network.transit, label: info.label, options: info.modes } } : {}),
          priority: details?.network?.publicWay ? {
            labels: priorityLabels[getLang()],
            signals: this.scene.roundSignals.filter(i => i.id === circle?.id),
          } : undefined,
          alerts: this.scene.roundIssues.filter(i => i.id === circle?.id).map(i => info.issue[i.reason]),
          title: this.kochaBand('27'), kalit: 'rk', joriy: this.tugunJoriy(n), yollar, nuqta,
          tanlov: [T('', 'Oddiy'), T('mini', 'Mini', 'R 8 m'), T('kichik', 'Kichik', 'R 14 m'), T('katta', 'Katta', 'R 22 m')] };
  }
  /** Tanlov qoʻyiladi: burilish joyi — koʻcha uchiga, aylanma — chorrahaga; boʻsh — olib tashlanadi. Bitta qadam (Ctrl+Z) */
  private tugunTanla(k: string): void {
    const n = this.kartaHol()?.n, doc = this.store.doc; if (!n || this.tugunJoriy(n) === k) return;
    if (n.t === 'end') {
      const st = doc.streets.find(s => s.id === n.sid)!, ends = { ...(st.ends ?? {}), [n.end]: k as EndKind }; if (!k) delete ends[n.end];
      this.run(() => this.store.dispatch({ type: 'updateStreet', id: st.id, patch: { ends: Object.keys(ends).length ? ends : undefined } })); return;
    }
    const qol = (doc.rounds ?? []).filter(r => r.id !== n.round?.id), kind = k as RoundKind;
    this.run(() => this.store.dispatch({ type: 'setRounds', rounds: k ? [...qol, { id: n.round?.id ?? uid('r_'), at: frame(doc.origin).toGeo(n.p), r: ROUND[kind].r, kind, ...(n.round?.transit ? { transit: n.round.transit } : {}) }] : qol }));
  }
  private tugunAmal(k: string): void {
    const q = this.kartaHol(); if (!q) return;
    if (k.startsWith('transit-')) {
      const current = q.n?.t === 'jn' ? q.n.round : undefined;
      const transit = k.slice(8);
      if (!current || !['auto', 'through', 'turn', 'around'].includes(transit)) return;
      const rounds = (this.store.doc.rounds ?? []).map(r => r.id !== current.id ? r :
        { ...r, transit: transit as import('../core/doc').RoundTransit });
      this.run(() => this.store.dispatch({ type: 'setRounds', rounds }));
      return;
    }
    if (k === 'saqla') this.osmSaqla(); else if (k === 'ochir') { if (q.o) this.removeOsmRoad(q.o.id); } else if (k === 'kes') this.kesish();
    else if (k === 'ula') { const n = q.n; if (n?.t !== 'end') return; const prev = this.plan(), r = this.streetEndPatches(this.store.doc, (sid, end) => sid === n.sid && end === n.end); this.tugId = null; this.selVtx = null;
      this.run(() => this.store.batch(() => { if (n.has) this.tugunTanlaUch(n.sid, n.end); this.store.dispatch({ type: 'updateStreets', patches: r.patches }); })); this.regenAfterStreets(prev); this.syncHandles(); this.renderPanel(); }
    else this.vtxApply(k as VtxOp);
  }
  private tugunTanlaUch(sid: string, end: 'a' | 'b'): void { const st = this.store.doc.streets.find(s => s.id === sid)!, ends = { ...(st.ends ?? {}) }; delete ends[end]; this.store.dispatch({ type: 'updateStreet', id: sid, patch: { ends: Object.keys(ends).length ? ends : undefined } }); }
  /** Mavjud koʻcha loyihaga olinadi: profili yoʻl sinfidan (boshqasini kesim lentasida tanlash mumkin), kontekst kvadratiga qirqib — eng uzun boʻlagi */
  private osmSaqla(): void {
    const o = this.osmPick; if (!o) return; const doc = this.store.doc, fr = frame(doc.origin), R = doc.context.radius, loc = o.pts.map(p => fr.toLocal(p) as XY), prev = this.plan();
    const axis = (clipLine(loc, -R, -R, R, R).sort((a, b) => b.length - a.length)[0] ?? loc).map(fr.toGeo);
    this.run(() => this.store.dispatch({ type: 'addStreet', axis, profile: profileForOsm(o.cls), osm: o.id })); this.regenAfterStreets(prev);
    this.osmPick = null; this.scene.setPreview([]); this.pickStreet(this.store.doc.streets[this.store.doc.streets.length - 1]?.id ?? null, o.at);
  }
  private tugunUy(): TugunUy {
    const px = (l: XY[]): Nuqta[] => { const b = this.el.scene.getBoundingClientRect(); return this.scene.chiziqEkran(l).map(p => [p.x - b.left, p.y - b.top]); };
    const halqa = (p: XY, half: number): { n: Nuqta; r: number } | null => { const a = px([p])[0], b = px([[p[0] + half, p[1]]])[0]; return a ? { n: a, r: Math.max(10, Math.min(28, b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 10)) } : null; };
    const ich = (n: Nuqta): boolean => { const e = this.el.scene; return n[0] > -20 && n[1] > -20 && n[0] < e.clientWidth + 20 && n[1] < e.clientHeight + 20; };
    /** 1 m ekranda, px; tugundagi eng katta tanlovning radiusi, m (core/streetends.endShapes) */
    const masshtab = (p: XY): number => { const [a, b] = px([p, [p[0] + 1, p[1]]]); return a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0; }, keng = (n: StNode): number => (n.t === 'end' ? 24 : ROUND.katta.r + 2.5);
    const oqlar = (sids: string[]): Nuqta[][] => { const fr = frame(this.store.doc.origin); return this.store.doc.streets.filter(s => sids.includes(s.id)).map(s => px(s.axis.map(p => fr.toLocal(p) as XY))); };
    return {
      sahna: this.el.scene,
      ekran: l => px(l as XY[]),
      tugunlar: () => this.tugunlar().map(n => { const q = halqa(n.p, n.half); return { id: n.id, n: q && ich(q.n) ? q.n : null, r: q?.r ?? 10, kam: n.t === 'end' && n.dead && !n.has, nom: tr(n.t === 'end' ? n.dead && !n.has ? 'Burilish joyi yoʻq' : 'Burilish joyi' : n.round ? 'Aylanma' : 'Chorraha') }; }),
      maydon: () => this.boshJoy(true),
      karta: () => this.tugunKarta(),
      langar: () => {
        const q = this.kartaHol(); if (!q) return null; const fr = frame(this.store.doc.origin);
        if (q.v) { const e = halqa(q.v.pts[q.v.i], 0); return e && ich(e.n) ? { n: e.n, r: q.n ? halqa(q.n.p, q.n.half)?.r ?? 10 : 10, keng: masshtab(q.v.pts[q.v.i]) * (q.n ? keng(q.n) : 0), oq: [px(q.v.pts)] } : null; }
        if (q.n) { const n = q.n, e = halqa(n.p, n.half); return e && ich(e.n) ? { ...e, keng: masshtab(n.p) * keng(n), oq: oqlar(n.t === 'end' ? [n.sid] : n.sids) } : null; }
        const pts = q.o!.pts.map(p => fr.toLocal(p) as XY), e = halqa(q.o!.at ? along(pts, project(pts, q.o!.at).t).at : along(pts, pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0) / 2).at, 0);
        return e && ich(e.n) ? { n: e.n, r: 7, oq: [px(pts)] } : null;
      },
      soya: k => {
        const q = this.kartaHol(); if (!q) return null; const { n, v, o } = q, fr = frame(this.store.doc.origin);
        if (v && ['del', 'cutHead', 'cutTail', 'dropSeg'].includes(k)) { const p = v.pts, i = v.i; return { yoq: [k === 'del' ? p.slice(Math.max(0, i - 1), i + 2) : k === 'cutHead' ? p.slice(0, i + 1) : k === 'cutTail' ? p.slice(i) : p.slice(i, i + 2)], ...(k === 'del' && p[i - 1] && p[i + 1] ? { yangi: [[p[i - 1], p[i + 1]]] } : {}) }; }
        if (o) return k === 'ochir' ? { yoq: [o.pts.map(p => fr.toLocal(p) as XY)] } : null;
        if (!n || k === 'split') return null;
        if (k === 'ula') { const u = this.kamchilik().uch.find(x => `u:${x.sid}:${x.end}` === n.id); return u ? { yangi: [[u.p, u.q]] } : null; }
        const e = this.tugunShakl(n, k), bor = this.tugunJoriy(n), h0 = !k && bor ? this.tugunShakl(n, bor) : undefined;
        return e ? { kontur: [e.outer, ...(e.island ? [e.island] : [])] } : h0 ? { yoq: [[...h0.outer, h0.outer[0]]] } : null;
      },
      och: id => this.tugunOch(id), tanla: k => this.tugunTanla(k), amal: k => this.tugunAmal(k), yop: () => this.tugunYop(),
    };
  }

  private setBlockUse(i: number, use: Use): void {
    const plan = this.plan(), b = plan.blocks[i]; if (!b) return;
    if (b.parcelId) this.run(() => this.store.dispatch({ type: 'updateParcel', id: b.parcelId!, patch: { use } }));
    else {
      const fr = frame(this.store.doc.origin);
      const old = this.store.doc.zones.find(z => z.id === b.labelId) ?? this.store.doc.zones.find(z => pointIn(fr.toLocal(z.at), b.rings));
      const zones = this.store.doc.zones.filter(z => z.id !== old?.id && !pointIn(fr.toLocal(z.at), b.rings));
      zones.push({ ...(old ?? {}), id: old?.id ?? uid('z_'), at: fr.toGeo(b.centroid), use });
      this.run(() => this.store.dispatch({ type: 'setZones', zones }));
    }
    // ijtimoiy funksiya berilsa — bino avtomatik joylashtiriladi
    if (isSocial(use)) { const j = this.plan().blocks.findIndex(x => pointIn(b.centroid, x.rings) && x.use === use); if (j >= 0) this.generateSocial(j); }
  }

  private demolition(): { all: number; kept: number; gone: number; foot: number; floorArea: number } {
    const doc = this.store.doc, list = this.scene.inSite;
    const keep = new Set(doc.keep); let foot = 0, fa = 0, gone = 0;
    for (const x of list) if (!keep.has(x.id)) { gone++; let a = 0; const r = x.rings[0]; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; a = Math.abs(a) / 2; foot += a; fa += a * Math.max(1, Math.round(x.h / 3.2)); }
    return { all: list.length, kept: list.length - gone, gone, foot, floorArea: fa };
  }

  /** Birlik nomi: K-2 (butun kvartal) yoki K-2.3 (parsel) */
  /* ---------- 10-band: ishlanayotgan hududni izolyatsiya qilish ---------- */
  private isoName = '';
  private static ISO_IC = '<path d="M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4"/><rect x="8" y="8" width="8" height="8" rx="1"/>';
  /** daha (kvartal) indeksi boʻyicha izolyatsiya; null — chiqish */
  private setIso(i: number | null): void {
    const doc = this.store.doc, plan = this.plan(), b = i != null ? plan.blocks[i] : null;
    if (!b) { this.isoName = ''; this.scene.setIsolation(null, doc); }
    else { const fr = frame(doc.origin); this.isoName = this.unitName(i!); this.scene.setIsolation([b.rings[0].map(fr.toGeo)], doc); }
    this.renderLblBar(); this.renderPanel();
  }
  private blockIndexAt(p: XY | null): number | null {
    return p ? this.scene.blockAt(p) : null;
  }
  private isoBtn(i: number | null): HTMLElement | string {
    if (i == null && !this.scene.isolated) return '';
    const on = this.scene.isolated;
    return h('button', { class: 'btn btn-block', id: 'isoGo', 'aria-pressed': on, title: tr('Faqat shu daha toʻliq chiziladi, qolgani — yengil fon (katta sahnada xotira va tezlik uchun)'), onclick: () => this.setIso(on ? null : i) },
      ...icl(Editor.ISO_IC, on ? tf('Izolyatsiyadan chiqish (${n})', { n: this.isoName }) : tr('Dahani izolyatsiya qilish')));
  }

  private unitName(i: number): string {
    const plan = this.plan(), b = plan.blocks[i]; if (!b) return '';
    if (!b.parcelId) return `D-${b.blockKey + 1}`;
    const same = plan.blocks.filter(x => x.blockKey === b.blockKey);
    return `D-${b.blockKey + 1}.${same.indexOf(b) + 1}`;
  }

  private parcelSize = 1.0;
  private gridMode: GridMode = 'street';
  private gridAngleDeg = 0;
  private parcelMethod: ParcelMethod = 'tor';

  /** Tanlangan birlikning kvartali uchun boʻlish variantlari */
  private parcelVars(): { whole: { rings: XY[][]; centroid: XY }; vars: ParcelVariant[] } | null {
    const plan = this.plan(), u = this.selBlock != null ? plan.blocks[this.selBlock] : null; if (!u) return null;
    const whole = computeWhole(this.store.doc, u.blockKey); if (!whole) return null;
    return { whole, vars: parcelVariants(whole.rings, this.parcelSize * 1e4, gridAngle(whole.rings, this.gridMode, this.gridAngleDeg)) };
  }
  private parcelThumb(whole: XY[][], cells: XY[][][], w = 96, hh = 64): string {
    const site = whole[0], xs = site.map(p => p[0]), ys = site.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const k = Math.min((w - 8) / Math.max(1, x1 - x0), (hh - 8) / Math.max(1, y1 - y0)), ox = (w - (x1 - x0) * k) / 2, oy = (hh - (y1 - y0) * k) / 2;
    const P = (p: XY) => `${(ox + (p[0] - x0) * k).toFixed(1)},${(oy + (y1 - p[1]) * k).toFixed(1)}`;
    const d = (r: XY[]) => `M${r.map(P).join('L')}Z`;
    return `<svg viewBox="0 0 ${w} ${hh}" width="${w}" height="${hh}"><path d="${d(site)}" fill="#f3e3b4"/>${cells.map(c => `<path d="${c.map(d).join('')}" fill="#f3e3b4" stroke="#6f6a60" stroke-width="0.9" fill-rule="evenodd"/>`).join('')}<path d="${d(site)}" fill="none" stroke="#c0392b" stroke-width="0.9"/></svg>`;
  }

  /** Tanlangan birlik joylashgan kvartalni (butunini) parsellarga boʻlish — tanlangan usulda */
  private subdivideSel(): void {
    const plan = this.plan(), u = this.selBlock != null ? plan.blocks[this.selBlock] : null; if (!u) return;
    const fr = frame(this.store.doc.origin), pv = this.parcelVars(); if (!pv) return;
    const { whole } = pv;
    const lab = this.store.doc.zones.find(z => z.id === u.labelId) ?? { id: uid('z_'), at: fr.toGeo(whole.centroid), use: u.use };
    const cells = (pv.vars.find(v => v.id === this.parcelMethod) ?? pv.vars[0])?.cells ?? [];
    if (cells.length < 2) { toast('Kvartal shu oʻlchamdan kichik — parsel oʻlchamini kamaytiring'); return; }
    this.run(() => this.store.dispatch({ type: 'setParcels', block: lab.id, label: lab, parcels: cells.map(r => ({ id: uid('pc_'), rings: r.map(x => x.map(fr.toGeo)), use: u.use })) }));
    this.selBlock = null; this.scene.selectBlock(null);
    toast(`${cells.length} ta parsel`);
  }

  /** Parsellar hujjatdagi koʻrinishi: tanlangan birlikning kvartali boʻyicha (yoʻq boʻlsa — butun kvartal bitta parsel) */
  /** 12.11 (egasi, G1 gʻoyasi): turar joy dahalarining SMZ ichidagi qismi — uy qoʻyib boʻlmaydi (SanQvaN 0103-25, 12-band).
   *  Har daha (parsel) SMZ chegarasi boʻyicha ajratiladi, ichki qism tanlangan ruxsat etilgan funksiyaga oʻtadi */
  private smzParts(): { b: Block; area: number }[] {
    const plan = this.plan(), dz = new Map<string, MultiPolygon>(), out: { b: Block; area: number }[] = [];
    if (this.normSet() !== 'UZ' || !this.store.doc.limits?.length) return out;
    for (const b of plan.blocks) {
      if (useDef(b.use).res <= 0) continue;
      if (!dz.has(b.use)) dz.set(b.use, denyZone(this.store.doc, b.use));
      const u = usableOf(b.rings[0], dz.get(b.use)!), a = u.total - u.usable;
      if (a >= 200) out.push({ b, area: a });
    }
    return out;
  }
  private smzAssign(to: Use): number {
    const doc = this.store.doc, fr = frame(doc.origin), seen = new Set<number>(); let n = 0;
    this.run(() => {
      for (const { b } of this.smzParts()) {
        if (seen.has(b.blockKey)) continue; seen.add(b.blockKey);
        const bp = this.blockParcels(b); if (!bp) continue;
        const next: { id: string; rings: XY[][]; use: Use }[] = []; let ch = false;
        for (const p of bp.list) {
          if (useDef(p.use).res <= 0) { next.push(p); continue; }
          const sp = splitByDeny(p.rings, denyZone(doc, p.use));
          if (!sp || !sp.inside.length) { next.push(p); continue; }
          if (!sp.outside.length) { next.push({ ...p, use: to }); ch = true; n++; continue; }
          next.push(...sp.inside.map(rr => ({ id: uid('pc_'), rings: rr, use: to })), ...sp.outside.map(rr => ({ id: uid('pc_'), rings: rr, use: p.use }))); ch = true; n += sp.inside.length;
        }
        if (ch) this.store.dispatch({ type: 'setParcels', block: bp.lab.id, label: bp.lab, parcels: next.map(p => ({ id: p.id, rings: p.rings.map(r => r.map(fr.toGeo)), use: p.use })) });
      }
    });
    return n;
  }

  private blockParcels(u: { labelId: string | null; blockKey: number; use: Use }): { lab: ZoneLabel; list: { id: string; rings: XY[][]; use: Use }[] } | null {
    const doc = this.store.doc, fr = frame(doc.origin), whole = computeWhole(doc, u.blockKey); if (!whole) return null;
    const lab = doc.zones.find(z => z.id === u.labelId) ?? { id: uid('z_'), at: fr.toGeo(whole.centroid), use: u.use };
    const ps = doc.parcels.filter(p => p.block === lab.id);
    return { lab, list: ps.length ? ps.map(p => ({ id: p.id, rings: p.rings.map(r => r.map(fr.toLocal)), use: p.use })) : [{ id: uid('pc_'), rings: whole.rings, use: u.use }] };
  }

  private commitParcels(lab: ZoneLabel, list: { id: string; rings: XY[][]; use: Use }[]): void {
    const fr = frame(this.store.doc.origin);
    this.run(() => this.store.dispatch({ type: 'setParcels', block: lab.id, label: lab, parcels: list.map(p => ({ id: p.id, rings: p.rings.map(r => r.map(fr.toGeo)), use: p.use })) }));
    this.selBlock = null; this.scene.selectBlock(null);
  }

  /* ===== 4-qadam: Parsellar va zonalar (MR-Q1) ===== */
  private parselPanel(body: HTMLElement): void {
    const plan = this.plan();
    if (this.selBlock != null && !plan.blocks[this.selBlock]) this.selBlock = null;
    const dm = this.demolition();
    if (dm.all) {
      body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Uchastkadagi mavjud binolar'))),
        h('div', { class: 'group', id: 'demo' },
          h('div', { class: 'li' }, h('span', { class: 'k' }, `${dm.all} ${tr('bino')}`, h('span', { class: 'sub' }, `${tr('saqlanadi')} ${dm.kept} · ${tr('buziladi')} ${dm.gone}${dm.gone ? ` · ${tr('qurilish izi')} ${fmt(dm.foot)} m² · ~${fmt(dm.floorArea)} m²` : ''}`))),
          h('div', { class: 'li', style: 'flex-wrap:wrap;gap:6px' },
            h('button', { class: 'btn btn-sm', id: 'keepAll', onclick: () => this.run(() => this.store.dispatch({ type: 'setKeep', keep: this.scene.inSite.map(x => x.id), at: this.keepAt(), rings: this.keepRings() })) }, tr('Hammasini saqlash')),
            h('button', { class: 'btn btn-sm', id: 'dropAll', onclick: () => this.run(() => this.store.dispatch({ type: 'setKeep', keep: [] })) }, tr('Hammasini buzish')),
            dm.gone ? h('button', { class: this.goneHidden ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-ghost', id: 'goneHide', 'aria-pressed': this.goneHidden, onclick: () => { this.goneHidden = !this.goneHidden; this.syncGone(); this.renderPanel(); } }, this.goneHidden ? `${tr('Buziladiganlar yashirilgan')} (${dm.gone})` : `${tr('Buziladiganlarni yashirish')} (${dm.gone})`) : '')),
        h('span', { class: 't-small' }, tr(this.goneHidden ? 'Buziladigan binolar sahnada koʻrinmaydi; hisob va koʻchirish xarajati saqlanadi. Qaytarib, binoni ikki marta bosib saqlash ↔ buzishni almashtirasiz.' : 'Sahnada binoni ikki marta bosing — saqlash ↔ buzish (birinchi bosish dahani tanlaydi). Buziladiganlar shaffof qizil. Keyingi qadamlarda ular avtomatik olib tashlanadi.')));
    }
    const tot = plan.blocks.filter(b => !b.parcelId).length + new Set(plan.blocks.filter(b => b.parcelId).map(b => b.blockKey)).size;
    body.append(h('div', { class: 'glabel' }, h('span', {}, tr('Kvartallar va parsellar')), h('span', {}, `${tot} ta · ${fmt(plan.blocks.reduce((s, b) => s + b.area, 0) / 1e4, 2)} ga`)),
      ...(() => { const box = h('div', { class: 'group', role: 'listbox', 'aria-label': tr('Kvartallar va parsellar') }); const items: LLItem[] = plan.blocks.map((b, i) => ({ group: b.use, groupLabel: useDef(b.use).name, color: `#${this.zcol(b.use).toString(16).padStart(6, '0')}`, text: `${this.unitName(i)} ${useDef(b.use).name}`, sel: i === this.selBlock, nodes: [h('button', { class: 'li', role: 'option', 'aria-selected': i === this.selBlock, 'data-block': i, style: i === this.selBlock ? 'background:var(--sel-soft)' : '', onclick: () => { this.selBlock = i === this.selBlock ? null : i; this.scene.selectBlock(this.selBlock); this.renderPanel(); } },
        h('i', { class: 'sw', style: `background:#${this.zcol(b.use).toString(16).padStart(6, '0')}` }), h('span', { class: 'k' }, `${this.unitName(i)} · ${fmt(b.area / 1e4, 2)} ga`, h('span', { class: 'sub' }, useDef(b.use).name)))] }));
        const q = longList(box, items, this.ll.blk, () => this.renderPanel(), { id: 'blkList' }); return q ? [q, box] : [box]; })());
    if (this.selBlock == null) { body.append(h('div', { class: 'note' }, tr('Kvartal yoki parselni roʻyxatdan yoki sahnada bosib tanlang.'))); }
    else {
      const i = this.selBlock, b = plan.blocks[i], groups = [...new Set(USES.map(u => u.group))];
      body.append(h('div', { class: 'glabel' }, h('span', {}, `${this.unitName(i)} ${tr('funksiyasi')}`), h('span', {}, `${USES.length} ta · ${groups.length} ${tr('guruh')}`)),
        ...groups.map(g => h('div', { class: 'ugrp' }, h('span', {}, g), h('div', {}, ...USES.filter(u => u.group === g).map(u => h('button', { class: 'uchip', 'aria-pressed': b.use === u.id, 'data-use': u.id, onclick: () => this.setBlockUse(i, u.id) }, h('i', { style: `background:#${u.color.toString(16).padStart(6, '0')}` }), u.name))))),
        ...(() => {
          // 02.11: logistika turi (bitta zona, tur — parametr: SMZ, joylashuv sharti, keyin generator andozasi)
          if (b.use !== 'logistika' && !PROD.includes(b.use)) return [];
          const z = this.store.doc.zones.find(q => q.id === b.labelId), ps = prodSzz(b.use, z?.sub);
          const setSub = (sub: string) => { if (!z) return; this.run(() => this.store.dispatch({ type: 'setZones', zones: this.store.doc.zones.map(q => q.id === z.id ? { ...q, sub } : q) })); };
          return [
            ...(b.use === 'logistika' ? [h('div', { class: 'glabel' }, h('span', {}, tr('Logistika turi'))), h('div', { class: 'ugrp', id: 'logiType', role: 'group', 'aria-label': tr('Logistika turi') }, h('div', {}, ...LOGI.map(t => h('button', { class: 'uchip', 'aria-pressed': logiType(z?.sub).id === t.id, 'data-logi': t.id, onclick: () => setSub(t.id) }, tr(t.name)))))] : []),
            ps ? h('span', { class: 't-small', id: 'prodSzz' }, `${tf('SMZ ${m} m', { m: ps.szz })} · ${tr(ps.ref)} · ${ps.flag === 'NORMA' ? tr('norma') : ps.flag === 'TALQIN' ? tr('talqin — tasdiqlash kerak') : tr('andoza')}`) : '',
            h('span', { class: 't-small' }, tr('ShNQ 2.07.01-23: 146-band — SMZ ichida turar joy, MTM, maktab, sport yoʻq; 147 — turar joy bilan tutash emas (koʻcha yoki yashil tasma); 174 — omborlar tashqi yoʻl va temir yoʻl yonida.')),
          ];
        })(),
        h('span', { class: 't-small' }, tr('Maktab, MTM yoki poliklinika berilsa — bino avtomatik joylashadi.')));
      // parsellarga boʻlish
      const sizeT = h('b', { class: 'num', style: 'min-width:56px;text-align:right' }, `${fmt(this.parcelSize, 2)} ga`);
      const size = range({ min: 0.1, max: 3, step: 0.05, value: this.parcelSize, id: 'pSize', 'aria-label': tr('Parsel oʻlchami'), oninput: v => { this.parcelSize = v; sizeT.textContent = `${fmt(v, 2)} ga`; }, onchange: () => this.renderPanel() });
      const ang = h('input', { type: 'number', class: 'input', min: -90, max: 90, step: 1, value: this.gridAngleDeg, id: 'pAng', 'aria-label': tr('Burchak, °') }) as HTMLInputElement;
      ang.onchange = () => { this.gridAngleDeg = Number(ang.value) || 0; this.renderPanel(); };
      const cutting = this.tool instanceof LineTool, merging = this.tool instanceof ClickTool;
      const pb = h('div', { class: 'col', id: 'parcelBox' },
        h('div', { class: 'glabel' }, h('span', {}, tr('Parsellar')), h('span', {}, tr('Oʻlchami'))),
        h('div', { class: 'row' }, h('div', { class: 'grow' }, size), sizeT),
        h('div', { class: 'glabel' }, h('span', {}, tr('Toʻr yoʻnalishi'))),
        h('div', { class: 'tiles', role: 'group', 'aria-label': tr('Toʻr') }, ...([['ns', 'Shimol–janub', '<path d="M12 4v16M8 8l4-4 4 4"/>'], ['angle', 'Burchak', '<path d="M5 19h14M5 19V5M5 19l10-10"/>'], ['street', 'Koʻcha boʻylab', '<path d="M4 8h16M4 16h16M9 4v16" stroke-dasharray="2 2"/>']] as const).map(([k, t, ic]) => h('button', { class: 'tile', 'aria-pressed': this.gridMode === k, 'data-grid': k, onclick: () => { this.gridMode = k; this.renderPanel(); } }, svgIcon(ic), h('span', {}, tr(t))))),
        this.gridMode === 'angle' ? h('div', { class: 'field' }, h('label', {}, tr('Burchak')), h('span', { class: 'unit' }, ang, h('span', {}, '°'))) : '',
        ...(() => { const pv = this.parcelVars(); if (!pv || !pv.vars.length) return [h('div', { class: 'note' }, tr('Kvartal shu oʻlchamdan kichik — parsel oʻlchamini kamaytiring.'))];
          if (!pv.vars.some(v => v.id === this.parcelMethod)) this.parcelMethod = pv.vars[0].id;
          return [h('div', { class: 'glabel' }, h('span', {}, tr('Boʻlish usuli'))), h('div', { class: 'tiles c4', role: 'listbox', 'aria-label': tr('Boʻlish usullari') }, ...pv.vars.map(v => h('button', { class: 'tile', 'data-pvar': v.id, 'aria-pressed': this.parcelMethod === v.id, title: v.note, onclick: () => { this.parcelMethod = v.id; this.renderPanel(); } },
            h('span', { class: 'th', html: this.parcelThumb(pv.whole.rings, v.cells, 64, 44) }), h('span', {}, v.name), h('span', { class: 'sub' }, `${v.cells.length} ${tr('parsel')}`))))]; })(),
        h('button', { class: 'btn btn-primary btn-block', id: 'pSplit', onclick: () => this.subdivideSel() }, tr('Kvartalni parsellarga boʻlish')),
        h('div', { class: 'row' },
          h('button', { class: cutting ? 'btn btn-sm btn-primary grow' : 'btn btn-sm grow', id: 'pCut', 'aria-pressed': cutting, onclick: () => {
            if (cutting) { this.setTool(null); return; }
            this.setTool(new LineTool(this.scene, r => {
              const u = this.plan().blocks[this.selBlock ?? -1]; const bp = u && this.blockParcels(u); if (!u || !bp) return;
              const target = bp.list.find(p => (u.parcelId ? p.id === u.parcelId : true)) ?? bp.list[0];
              // 02.11 (egasi): erkin yoʻnalish — siniq chiziq (2 va undan koʻp nuqta) boʻylab
              const parts = splitPath(target.rings, r);
              if (parts.length < 2) { toast(tr('Chiziq parselni kesib oʻtmadi')); return; }
              this.commitParcels(bp.lab, [...bp.list.filter(p => p !== target), ...parts.map(rr => ({ id: uid('pc_'), rings: rr, use: target.use }))]);
              this.setTool(null);
            }, toast, p => p, 'Kesish chizigʻi: nuqtalarni bosing (istalgan yoʻnalishda) · 2× bosish yoki Enter — kesish · Esc — bekor'));
          } }, tr(cutting ? 'Kesish…' : 'Kesish')),
          h('button', { class: merging ? 'btn btn-sm btn-primary grow' : 'btn btn-sm grow', id: 'pMerge', 'aria-pressed': merging, disabled: !b.parcelId, onclick: () => {
            if (merging) { this.setTool(null); return; }
            this.setTool(new ClickTool(tr('Qoʻshni parselni bosing · Esc — bekor'), xy => {
              const plan2 = this.plan(), u = plan2.blocks[this.selBlock ?? -1], o = plan2.blocks.find(x => x.parcelId && x.blockKey === u?.blockKey && x !== u && pointIn(xy, x.rings));
              const bp = u && this.blockParcels(u); if (!u || !o || !bp) { toast(tr('Shu kvartaldagi qoʻshni parselni bosing')); return; }
              const A = bp.list.find(p => p.id === u.parcelId), B = bp.list.find(p => p.id === o.parcelId); if (!A || !B) return;
              const m = merge(A.rings, B.rings); if (!m) { toast(tr('Parsellar qoʻshni emas')); return; }
              this.commitParcels(bp.lab, [...bp.list.filter(p => p !== A && p !== B), { id: A.id, rings: m, use: A.use }]);
              this.setTool(null);
            }));
          } }, tr('Birlashtirish')),
          h('button', { class: 'btn btn-sm grow', id: 'pClear', disabled: !b.parcelId, onclick: () => { const bp = this.blockParcels(b); if (bp) { this.run(() => this.store.dispatch({ type: 'setParcels', block: bp.lab.id, parcels: [] })); this.selBlock = null; this.scene.selectBlock(null); } } }, tr('Butun kvartal'))),
        ...(() => {
          // 02.11 (egasi): kvartal yoki parselni SMZ (bufer) chegarasi boʻyicha bir bosishda ajratish
          // 11.11 (L8): SMZ — Oʻzbekiston meʼyorlari tushunchasi (SanQvaN 0103-25); xorijiy toʻplamda tugma koʻrsatilmaydi (NYC da chiqardi)
          if (this.normSet() !== 'UZ') return [];
          const soft = limitZones(this.store.doc).soft; if (!soft.length) return [];
          const bp = this.blockParcels(b); if (!bp) return [];
          const target = bp.list.find(p => (b.parcelId ? p.id === b.parcelId : true)) ?? bp.list[0], sp = target && splitByZones(target.rings, soft.flatMap(z => z.polys));
          if (!sp) return [];
          return [h('button', { class: 'btn btn-sm btn-block', id: 'pSzz', onclick: () => {
            const deny = (SZZ_DENY as readonly string[]).includes(target.use), inUse: Use = deny ? 'himoya' : target.use;   // 3b: park SMZ da taqiq (2.17) — himoya koʻkalamzorligi (2.19)
            this.commitParcels(bp.lab, [...bp.list.filter(p => p !== target), ...sp.inside.map(rr => ({ id: uid('pc_'), rings: rr, use: inUse })), ...sp.outside.map(rr => ({ id: uid('pc_'), rings: rr, use: target.use }))]);
            toast(deny ? tr('SMZ qismi ajratildi va koʻkalamzor qilib belgilandi (SanQvaN 0103-25, 12 va 13-bandlar) — kerak boʻlsa, ruxsat etilgan funksiyaga (sinfi past ishlab chiqarish obyekti, 14-band) almashtiring.') : tr('SMZ qismi alohida parsel qilib ajratildi.'));
          } }, ...icl('<path d="M4 20L20 4M4 4h7M13 20h7"/>', tf('SMZ chegarasi boʻyicha ajratish (${n} + ${m})', { n: sp.inside.length, m: sp.outside.length })))];
        })(),
        b.parcelId ? h('span', { class: 't-small', id: 'parcelEditHint' }, tr('Parsel chegarasini sahnada burchaklaridan sudrab toʻgʻrilang (oraliq nuqta — yangi burchak, ikki marta bosish — oʻchirish).')) : '',
        h('span', { class: 't-small' }, tr('Kesish — tanlangan parsel ustida istalgan yoʻnalishda siniq chiziq chizing (2× bosish yoki Enter). Kvartalni qayta boʻlish undagi parsellar seksiyalarini oʻchiradi.')));
      body.append(pb);
    }
    if (dm.all && dm.gone) this.compSection(body);
  }

  /* ---------- koʻchirish xarajati (OʻRQ-781 / OʻRQ-1149) ---------- */
  private demoList(): DemoBuilding[] {
    const keep = new Set(this.store.doc.keep);
    return this.scene.inSite.filter(x => !keep.has(x.id)).map(x => ({ id: x.id, area: area(x.rings[0]), h: x.h, kind: (x as { kind?: string }).kind }));
  }
  private comp(): CompResult | null { const l = this.demoList(); return l.length ? compensation(l, this.store.doc.settings.comp) : null; }
  private monitorMsg = '';
  private async loadMonitoring(): Promise<void> {
    this.monitorMsg = 'Yuklanmoqda…'; this.renderPanel();
    try {
      const r = await fetch(MONITORING_URL, { cache: 'no-store' }); if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const m = parseMonitoring(await r.text()); if (!m || (!m.flat && !m.house)) throw new Error('maʼlumot yoʻq');
      const c = this.store.doc.settings.comp;
      this.run(() => this.store.dispatch({ type: 'setSettings', patch: { comp: { ...c, priceFlat: m.flat ?? c.priceFlat, priceHouse: m.house ?? c.priceHouse, priceSource: `uybor.uz, Toshkent, ${m.date} — shahar median (soʻralgan narx)` } } }));
      this.monitorMsg = `Toshkent median: kvartira ${m.flat ?? '—'}, hovli ${m.house ?? '—'} $/m² (${m.date}).`;
    } catch (e) { this.monitorMsg = `Monitoring maʼlumoti olinmadi: ${(e as Error).message}. Narxni qoʻlda kiriting.`; }
    this.renderPanel();
  }
  private compSection(body: HTMLElement): void {
    if (this.normSet() !== 'UZ') return;   // 14.11 audit: OʻRQ-781/1149 va Toshkent narxi — faqat Oʻzbekiston toʻplamida
    const c = this.store.doc.settings.comp, R = this.comp(); if (!R) return;
    const set = (patch: Partial<CompParams>) => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { comp: { ...c, ...patch } } }));
    const num = (k: keyof CompParams, label: string, unit: string, step = 1) => { const e = h('input', { type: 'number', class: 'input', min: 0, step, value: c[k] as number, 'data-comp': k, 'aria-label': `${label}, ${unit}` }) as HTMLInputElement;
      e.onchange = () => { const v = Number(e.value); if (!(v >= 0)) return;
        const src = k === 'priceFlat' || k === 'priceHouse' ? 'qoʻlda' : k === 'priceNonres' && c.priceSource && !c.priceSource.includes('noturar') ? `${c.priceSource}; noturar — qoʻlda` : c.priceSource;
        set({ [k]: v, priceSource: src } as Partial<CompParams>); };
      return h('div', { class: 'field', style: 'min-width:0' }, h('label', {}, label), h('span', { class: 'unit' }, e, h('span', {}, unit))); };
    const usd = (v: number) => fmt(Math.round(v));
    const NAME: Record<string, string> = { hovli: tr('Hovli uylar'), kvartira: tr('Koʻp kvartirali'), noturar: tr('Noturar') };
    const gfa = this.last?.d.gfa ?? 0, resNet = this.last?.d.resNet ?? 0;
    body.append(h('details', { class: 'how', id: 'compBox', open: this.compOpen }, h('summary', { onclick: () => { this.compOpen = !this.compOpen; } }, svgIcon(IC.info), tr('Koʻchirish xarajati (dastlabki baho)')),
      h('div', { class: 'col' },
        h('div', { class: 'seg sm', role: 'group' }, ...([['orq781', '781: olib qoʻyish'], ['orq1149', '1149: renovatsiya']] as const).map(([k, t]) => h('button', { 'aria-pressed': c.regime === k, 'data-regime': k, onclick: () => set({ regime: k }) }, t))),
        h('div', { class: 'row3' }, num('priceFlat', tr('Kvartira'), '$/m²', 10), num('priceHouse', tr('Hovli'), '$/m²', 10), num('priceNonres', tr('Noturar'), '$/m²', 10)),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-sm', id: 'compMon', onclick: () => void this.loadMonitoring() }, tr('Monitoringdan')), h('span', { class: 't-small', id: 'compSrc' }, c.priceSource ? `${tr('Manba')}: ${priceSourceText(c.priceSource, tr)}` : tr('Manba: kiritilmagan'))),
        this.monitorMsg ? h('div', { class: 'note' }, this.monitorMsg === 'Yuklanmoqda…' ? kutYoz(tr(this.monitorMsg)) : this.monitorMsg) : '',
        h('div', { class: 'row2' }, num('rentRate', tr('Ijara'), '$/m²·oy', 0.5), num('rentMonths', tr('Ijara'), tr('oy')), num('movingPerHh', tr('Koʻchish'), '$/xon.', 10), num('profitRate', tr('Foyda'), '$/m²·yil', 5)),
        h('table', { class: 'tbl', id: 'compTab' },
          h('thead', {}, h('tr', {}, h('th', {}, tr('Toifa')), h('th', {}, 'm²'), h('th', {}, tr('Xon.')), h('th', {}, '$'))),
          h('tbody', {},
            ...R.rows.map(r => h('tr', {}, h('td', {}, `${NAME[r.kind]} (${r.n})`), h('td', { class: 'num' }, fmt(Math.round(r.floorArea))), h('td', { class: 'num' }, r.households ? String(r.households) : '—'), h('td', { class: 'num' }, R.missing.includes(r.kind) ? tr('narx yoʻq') : usd(r.market)))),
            h('tr', {}, h('td', { colspan: 3 }, `${tr('Noqulaylik uchun')} ${R.pct} % (${c.regime === 'orq1149' ? '1149: 41-modda' : '781: 23-modda'})`), h('td', { class: 'num' }, usd(R.inconvenience))),
            h('tr', {}, h('td', { colspan: 3 }, `${tr('Vaqtinchalik ijara')} (${c.rentMonths} ${tr('oy')}) ${tr('va koʻchish')}`), h('td', { class: 'num' }, c.rentRate || c.movingPerHh ? usd(R.rent + R.moving) : tr('kiritilmagan'))),
            h('tr', {}, h('td', { colspan: 3 }, `${tr('Noturar: boy berilgan foyda')} (${R.profitYears} ${tr('yil')})`), h('td', { class: 'num' }, c.profitRate ? usd(R.profit) : tr('kiritilmagan'))),
            h('tr', {}, h('td', { colspan: 3 }, h('b', {}, tr('Jami'))), h('td', { class: 'num' }, h('b', {}, usd(R.total)))))),
        h('span', { class: 't-small' }, gfa ? `${tr('Loyiha GFA ning har m² iga')} ${fmt(R.total / gfa, 0)} $. ` : '',
          `${tr('Qaytariladigan turar joy maydoni')} ≈ ${fmt(Math.round(R.resArea))} m² (${R.households} ${tr('xonadon')})${resNet ? ` — ${tr('loyiha kvartiralarining')} ${fmt(R.resArea / resNet * 100, 0)} %` : ''}${c.regime === 'orq1149' ? ' (42-modda: ' + tr('beriladigan maydon avvalgisidan kam boʻlmasligi kerak') + ')' : ' (25-modda: ' + tr('teng qiymatli, ijtimoiy normadan kam boʻlmagan') + ')'}.`),
        R.missing.length ? h('div', { class: 'note warn' }, `${tr('Narx kiritilmagan')}: ${R.missing.map(k => NAME[k]).join(', ')} — ${tr('jami toʻliq emas')}.`) : '',
        h('span', { class: 't-small' }, tr('Bu baholovchi xulosasi emas (OʻRQ-781, 29-modda: qiymatni baholovchi tashkilot belgilaydi).') + ' ' + tr('Bozor qiymati — eʼlonlardagi soʻralgan narx yoki kiritilgan qiymat × maydon; maydon OSM dogʻi va balandligidan taxmin') + `, ${tr('kvartirada')} ×${fmt(c.flatNet, 2)}. ` + tr('Yerga boʻlgan huquq va dov-daraxtlar alohida hisoblanmagan (hovli narxida yer bor). Yangi uy 24 oydan kechiksa — kuniga 0,05 % penya (781: 24-modda; 1149: 43–44-moddalar). OʻRQ-1149 12.12.2026 dan kuchga kiradi; avariya uyi uchun 4/5 rozilik shart emas (36-modda).')))));
  }

  /* ===== 5-qadam: Yashil karkas (MR-Q2) ===== */
  /** 06.12: mavjud daraxtlar — Toshkent daraxtlar reyestri (green.tashkent.uz, Lab proksi) yoki fayl inventarizatsiyasi (Varaqlar → Daraxtlar xaritasi) */
  private regBusy = false;
  private treeRegBox(): HTMLElement {
    const all = this.store.doc.treeInv ?? [], inv = all.filter(t => !t.atrof), reg = inv.filter(t => t.src === 'reyestr').length, nAt = all.length - inv.length;
    // 22.12: bitta qator — nomi va soni chapda, yuklash oʻngda
    return h('div', { class: 'group', id: 'treeReg' }, h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Mavjud daraxtlar'),
      h('span', { class: 'sub', id: 'treeRegN' }, all.length ? tf('${n} ta (daraxtlar reyestri ${r}, fayl ${f})', { n: fmt(inv.length), r: fmt(reg), f: fmt(inv.length - reg) }) : tr('yuklanmagan')),
      nAt ? h('span', { class: 'sub', id: 'treeRegAt' }, tf('atrofda ${n} ta — faqat maketda, hisobga kirmaydi', { n: fmt(nAt) })) : ''),
      h('button', { class: 'btn btn-sm', id: 'treeRegLoad', disabled: this.regBusy || !this.store.doc.site, onclick: () => void this.loadTreeReg() }, tr(reg || nAt ? 'Daraxtlar reyestrini yangilash' : 'Daraxtlar reyestridan yuklash'))));   // 10.12 (egasi): izoh yashirildi
  }
  private async loadTreeReg(): Promise<void> {
    const ring = this.store.doc.site?.rings?.[0]; if (!ring?.length || this.regBusy) return;
    const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]), pad = 0.0004;   // ≥ TREE_NEAR (25 m)
    const bb: [number, number, number, number] = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
    if (bb[2] - bb[0] > 0.059 || bb[3] - bb[1] > 0.059) { toast(tr('Uchastka reyestr uchun juda katta')); return; }
    const inRing = (ll: [number, number]) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > ll[1]) !== (b[1] > ll[1]) && ll[0] < (b[0] - a[0]) * (ll[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    this.regBusy = true; this.renderPanel(); toast(tr('Daraxtlar reyestri yuklanmoqda…'));
    try {
      const [{ loadRegistry, ringDist, TREE_NEAR, TREE_EDGE }, { apiBase }] = await Promise.all([import('../core/trees'), import('../account/config')]);
      // 12.12: chegara ichidagi va chegaradan 25 m gacha (koʻcha chetidagi) daraxtlar — ular ham saqlanishi va masofa meʼyori uchun kerak
      const stat = { all: 0 }, reg = (await loadRegistry(bb, apiBase(), fetch.bind(globalThis), ll => inRing(ll) || ringDist(ll, ring) <= TREE_NEAR, stat)).map(t => (inRing(t.at) || ringDist(t.at, ring) <= TREE_EDGE ? t : { ...t, atrof: true as const })), nIn = reg.filter(t => !t.atrof).length;
      this.run(() => this.store.dispatch({ type: 'setTreeInv', trees: [...(this.store.doc.treeInv ?? []).filter(t => t.src !== 'reyestr'), ...reg] }));
      // 23.12 (egasi): reyestr garajdan keyin yuklansa ham chegara qimmatbaho daraxtni chetlab oʻtadi
      const cutG = garagesHit(this.store.doc); for (const g of cutG) this.placeEntries(g.grp ?? null, true);
      // 12.12 (egasi: «daraxt reyestri yuklanmayapti»): reyestr javob bergan, lekin chegara ichida daraxt yoʻq — sababi aniq aytiladi
      toast(reg.length ? tf('${n} ta daraxt reyestrdan yuklandi: uchastka ichida ${a} (fakt), chegaradan 25 m gacha ${b} (faqat maketda)', { n: reg.length, a: nIn, b: reg.length - nIn }) : stat.all ? tf('Reyestr javob berdi: uchastka ichida va chegaradan 25 m gacha daraxt yoʻq (yaqin atrofda ${n} ta bor). Bu hudud reyestrga hali kiritilmagan boʻlishi mumkin.', { n: stat.all })
        : tr('Reyestr javob berdi, lekin bu joyda birorta daraxt yoʻq — hudud reyestrga hali kiritilmagan (reyestr faqat Toshkent shahri).'));
      if (cutG.length && !garagesHit(this.store.doc).length) toast(tr('Yer osti avtoturargoh chegarasi qimmatbaho daraxtlarni chetlab oʻtadigan qilib qayta hisoblandi'));
    } catch { toast(tr('Daraxtlar reyestri javob bermadi')); } finally { this.regBusy = false; this.renderPanel(); }
  }
  private yashilPanel(body: HTMLElement): void {
    const ua = this.normSet() === 'UA', GM = ua ? UA_GREEN : GREEN_86, UAR: Record<string, string> = { 'green-86': 'ua-green-82', 'play-89': 'ua-play-64' }, all = ua && this.last ? this.allRules(true) : [];
    const plan = this.plan(), d = this.last?.d, doc = this.store.doc, R = (id: string) => ua ? all.find(r => r.id === UAR[id]) : this.last?.results.find(r => r.id === id);
    const chip = (id: string, t: string) => { const r = R(id); if (!r) return ''; const c = r.status === 'pass' ? 'ok' : r.status === 'fail' ? 'bad' : r.status === 'review' ? 'warn' : 'na'; return h('span', { class: `chip ${c}`, 'data-s': r.status, title: r.note ?? '' }, h('i'), t); };
    const row = (k: string, sub: string, v: string, c: HTMLElement | string = '') => h('div', { class: 'li' }, h('span', { class: 'k' }, k, sub ? h('span', { class: 'sub' }, sub) : ''), h('span', { class: 'v' }, v), c);
    // 11.11 (L2): hisob natijasi hali yoʻq (yoki eskirgan) — 0 koʻrsatilmaydi, qayta hisoblanadi
    if (!d) { void this.recompute(); body.append(h('div', { class: 'note', id: 'greenWait' }, kutYoz(tr('Hisoblanmoqda…')))); return; }
    const share = (d?.greenShareTotal ?? 0) * 100, base = Math.max(1, d?.greenBase ?? 0), noYards = !doc.settings.yards && doc.buildings.length > 0;
    // 27.10 (A variant): bitta foiz + manbalar boʻyicha toʻplangan chiziq; qolganlari «Batafsil» ichida
    const seg = (cls: string, v: number, bg = '') => v > 0 ? h('i', { class: cls, style: `width:${Math.min(100, v / base * 100).toFixed(2)}%${bg ? ';background:' + bg : ''}` }) : '';
    const leg = (cls: string, name: string, v: string, bg = '') => h('span', { class: 'gl' }, h('i', { class: cls, ...(bg ? { style: `background:${bg}` } : {}) }), `${tr(name)} ${v}`);
    // 08.12 (3-band): yer osti avtoturargohi ustidagi maysa — shtrix (hovli maysasi ichida, 92-band); yer usti stilobat tomi — sozlama bilan
    const UGB = 'repeating-linear-gradient(45deg,#7fb067 0 2px,#c4dfb2 2px 5px)', STB = '#7fc0b4', ug = d?.greenUg ?? 0, st = (d?.greenSt ?? 0) + (d?.playSt ?? 0);
    body.append(
      h('div', { class: 'group flat', id: 'greenKpi', style: 'padding:12px;display:flex;flex-direction:column;gap:8px' },
        h('div', { class: 'row' }, h('div', { class: 'kpi', style: 'flex:1' }, h('b', {}, `${fmt(share, 0)} %`), h('span', {}, tr('Yashillik darajasi'))), chip('green-86', `${tr('meʼyor')} ≥ ${GM} %`)),
        h('div', { class: 'gbar', role: 'img', 'aria-label': `${tr('Yashillik darajasi')} ${fmt(share, 0)} %` },
          h('div', { class: 'gfill' }, seg('g-park', d?.greenArea ?? 0), seg('g-yard', (d?.yardGreen ?? 0) - ug), seg('g-ug', ug, UGB), seg('g-play', d?.yardPlay ?? 0), d?.greenStIn ? seg('g-st', st, STB) : ''), h('b', { style: `left:${GM}%`, title: `${GM} %` })),
        h('div', { class: 'glegend' },
          leg('g-park', 'Park va skverlar', `${fmt(d?.greenArea ?? 0)} m²`),
          leg('g-yard', 'Hovli maysasi', noYards ? `— ${tr('oʻchiq')}` : `${fmt(d?.yardGreen ?? 0)} m²`),
          ug > 0 ? leg('g-ug', 'shundan yer osti avtoturargohi ustida', `${fmt(ug)} m²`, UGB) : '',
          leg('g-play', 'Maydonchalar', `${fmt(d?.yardPlay ?? 0)} m²`),
          st > 0 && d?.greenStIn ? leg('g-st', 'Stilobat tomida', `${fmt(st)} m²`, STB) : ''),
        // yer usti stilobat tomi: sukutda 86-band ulushiga kirmaydi (92-band — faqat yer osti va yarim yer osti inshootlari); yoqilsa — TALQIN, «koʻrib chiqish»
        st > 0 ? h('div', { class: 'li', id: 'stGreenRow', style: 'padding:0' }, h('span', { class: 'k' }, tr('Stilobat tomini hisobga olish'),
            h('span', { class: 'sub' }, tf('Tomda ${a} m² maysa va maydonchalar · u bilan ${p} % · TALQIN', { a: fmt(st), p: fmt((d?.greenShareSt ?? 0) * 100, 0) }))),
          sw({ id: 'stGreen', label: tr('Stilobat tomini hisobga olish'), on: doc.settings.stGreen === true, onchange: v => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { stGreen: v ? true : undefined } })) })) : '',
        // 08.12 (egasi, H2): inshoot ustidagi grunt — ShNQ 2.03.10-24, 7-ilova, 3-band; 0,9 m dan yupqa boʻlsa inshoot ustiga daraxt ekilmaydi
        ug > 0 || (d?.greenSt ?? 0) > 0 ? (() => {
          const s0 = d?.soil ?? SOIL_DEF, cm = (v: number) => String(v).replace('.', ',');
          const b = (v: number) => h('button', { 'data-soil': String(v), 'aria-pressed': Math.abs(s0 - v) < 0.005, onclick: () => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { soil: v === SOIL_DEF ? undefined : v } })) }, cm(v));
          return h('div', { id: 'soilRow', style: 'display:flex;flex-direction:column;gap:6px' },
            h('div', { class: 'li', style: 'padding:0' }, h('span', { class: 'k' }, tr('Inshoot ustidagi grunt'),
              // 09.12 (egasi): izoh faqat « · » da uziladi — «buta ≥» va «0,4» bir qatorda qoladi
              ua ? h('span', { class: 'sub', id: 'soilHint' }, tr(NOT_DBN)) : h('span', { class: 'sub', id: 'soilHint' }, ...tf('daraxt ≥ 0,9 m · buta ≥ 0,4 · maysa ≥ 0,25 · yuk ≈ ${t} t', { t: fmt(d?.soilLoad ?? 0) }).split(' · ')
                .flatMap((x, i) => [i ? ' · ' : '', h('span', { style: 'white-space:nowrap' }, x)]))), chip('tom-grunt', 'ShNQ 2.03.10-24')),
            h('div', { class: 'seg', role: 'group', 'aria-label': tr('Inshoot ustidagi grunt') }, b(0.25), b(0.4), b(0.9), b(1), b(1.5)),
            d?.treesOff ? h('span', { class: 't-small', id: 'soilTreesOff' }, tf('Grunt yupqa — inshoot ustidan ${n} ta daraxt olindi', { n: d.treesOff })) : '');
        })() : '',
        noYards ? h('div', { class: 'note warn row', id: 'yardsOff', style: 'align-items:center;justify-content:space-between' }, h('span', {}, tr('Hovlilar hisobga olinmayapti')),
          h('button', { class: 'btn btn-sm btn-primary', onclick: () => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { yards: true } })) }, tr('Yoqish'))) : '',
        h('span', { class: 'norm' }, svgIcon(IC.book), ua ? UA_GREEN_SRC : 'ShNQ 2.07.01-23 · 86-band')),
      // 06.12 (egasi: «daraxt reyestri Master rejada ham koʻrinsin; loyiha daraxtlari boʻsh joyga va yoʻl chetiga»)
      this.treeRegBox(),
      h('details', { class: 'how', id: 'greenMore' }, h('summary', {}, svgIcon(IC.info), tr('Batafsil: kishi boshiga, maydonchalar, daraxtlar')),
        h('div', { class: 'col' },
          h('div', { class: 'group', id: 'greenSt' },
            row(tr('Yashil kvartallar (park, skver)'), '', `${fmt(d?.greenArea ?? 0)} m²`),
            row(tr('Hovlilar maysasi'), '', `${fmt(d?.yardGreen ?? 0)} m²`),
            row(ua ? tr('Maydonchalar va yoʻlaklar') : tr('Maydonchalar va yoʻlaklar (87-band)'), ua ? '≤ 30 % · ДБН Б.2.2-12:2019, п. 6.1.5' : '', `${fmt(d?.yardPlay ?? 0)} m²`),
            ua ? (() => { const v = uaGreenPP(d); return row(tr('Koʻkalamzor, kishi boshiga'), 'ДБН Б.2.2-12:2019, п. 6.1.5', d.population ? `${fmt(v, 1)} m²` : '—', d.population ? h('span', { class: `chip ${v >= UA_GREEN_PP ? 'ok' : 'bad'}` }, h('i'), `≥ ${UA_GREEN_PP}`) : ''); })() :
            row(tr('Umumiy foydalanish, kishi boshiga'), '36-jadval', d?.population ? `${fmt(d.greenPerPerson, 1)} m²` : '—', chip('green-36', '≥ 3')),
            row(tr('Hovli maydonchalari'), ua ? 'ДБН Б.2.2-12:2019, табл. 6.4' : '4-jadval', d?.playNeed ? `${fmt(d.playGot)} / ${fmt(d.playNeed)} m²` : '—', chip('play-89', ua ? 'табл. 6.4' : '4-jadval')),
            row(tr('Daraxtlar: hovlida / koʻchada'), '', `${fmt(d?.yardTrees ?? 0)} / ${fmt(this.streetTrees())}`),
            d?.greenRoof ? row(tr('Yashil tomlar (hisobga kirmaydi)'), '', `${fmt(d.greenRoof)} m²`) : ''),
          // 05.11: 90-band — qisqartirish asoslari (faktga bogʻliq, sukut — oʻchiq)
          ua ? '' : h('div', { class: 'group', id: 'play90' },
            h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Mavze sport-sogʻlomlashtirish majmuasi bor'), h('span', { class: 'sub' }, tr('90-band: bolalar, kattalar va sport maydonchalari ×0,5'))),
              sw({ id: 'play90Sport', label: tr('Mavze sport-sogʻlomlashtirish majmuasi bor'), on: doc.settings.play90?.sport === true, onchange: v => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { play90: { ...(doc.settings.play90 ?? {}), sport: v } } })) })),
            h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Chang boʻronli hudud, xoʻjalik uchun yopiq inshoot'), h('span', { class: 'sub' }, tr('90-band: xoʻjalik maydonchasi ×0,5'))),
              sw({ id: 'play90Dust', label: tr('Chang boʻronli hudud, xoʻjalik uchun yopiq inshoot'), on: doc.settings.play90?.dust === true, onchange: v => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { play90: { ...(doc.settings.play90 ?? {}), dust: v } } })) }))),
          d?.playRoof ? h('span', { class: 't-small' }, tf('Shundan stilobat tomida ${a} m² (92-band)', { a: fmt(d.playRoof) })) : '',
          h('div', { class: 'group' }, h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Hovlilarni avtomatik obodonlashtirish'), h('span', { class: 'sub' }, tr('trotuar, maysa, maydonchalar, yoʻlak, daraxtlar'))),
            sw({ id: 'yardsOn', label: tr('Hovlilarni avtomatik obodonlashtirish: trotuar, maysa, maydonchalar, yoʻlak, daraxtlar'), on: doc.settings.yards, onchange: v => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { yards: v } })) }))),
          h('span', { class: 't-small' }, tr('Hovlilar: binolar atrofida 3 m trotuar; 4-jadval maydonchalari binolardan meʼyoriy masofada (bolalar ≥ 10 m, kattalar ≥ 6, sport ≥ 10, xoʻjalik ≥ 20); qolgani maysa, daraxtlar binodan ≥ 5 m. Bu eskiz — joylashuvni loyihachi aniqlaydi.')))),
      h('details', { class: 'how', id: 'greenBlocks' }, h('summary', {}, svgIcon(IC.info), tr('Kvartallarni park qilish')),
        h('div', { class: 'group' }, ...plan.blocks.map((b, i) => h('div', { class: 'li' }, h('span', { class: 'k' }, `${this.unitName(i)} · ${fmt(b.area / 1e4, 2)} ga`, h('span', { class: 'sub' }, useDef(b.use).name)),
          sw({ 'data-green': i, label: `${this.unitName(i)} — ${tr('Park / bogʻ')}`, on: b.use === 'yashil', onchange: v => this.setBlockUse(i, v ? 'yashil' : 'turar') }))))));
  }
  private streetTrees(): number {
    const doc = this.store.doc, fr = frame(doc.origin);
    return doc.streets.length ? projectStreetsGeo(doc.streets.map(s => ({ id: s.id, axis: s.axis.map(fr.toLocal), parts: profileById(s.profile).parts })), () => 0, [], { rounds: endShapes(doc), curbR: doc.settings.recon ? CURB_R_RECON : CURB_R }).trees.length : 0;
  }

  /* ---------- qadamlar ---------- */
  private locked(s: StepDef): string | null {
    if (s.phase > BUILT_PHASE) return `${s.phase}-bosqichda quriladi`;
    if (['hajm', 'kocha', 'parsel', 'yashil', 'quyosh', 'fasad', 'kvartira', 'xizmat'].includes(s.id) && !this.store.doc.site) return 'Avval uchastkani chizing';
    return null;
  }
  private done(s: StepDef): boolean {
    const d = this.store.doc;
    return s.id === 'uchastka' ? !!d.site : s.id === 'hajm' ? d.buildings.length > 0 : s.id === 'kocha' ? d.streets.length > 0 : s.id === 'parsel' ? d.zones.length > 0 : s.id === 'yashil' ? (d.zones.some(z => z.use === 'yashil') || (d.settings.yards && d.buildings.length > 0)) : false;
  }

  /** 19.12 (egasi): Master reja rejimi — «Tezkor TIA», «Dastlabki master reja» yoki toʻliq (ui/rejim.ts); faqat koʻrinish */
  private rejimSlot = h('span', { class: 'rejimslot' });
  private renderRejim(): void {
    this.rejimSlot.replaceChildren(rejimEl(this.store.doc.id, () => {
      const r = getRejim(this.store.doc.id);
      if (!stepIn(r, this.step.id)) { const f = STEPS.find(x => stepIn(r, x.id)); if (f) { this.go(f); } }
      this.renderRejim(); this.renderRail(); this.fitTabs();
    }));
  }
  private renderRail(): void {
    const r = this.el.rail; r.replaceChildren();
    const rj = getRejim(this.store.doc.id), full = !rj || rj === 'toliq';
    STEPS.forEach((s, i) => {
      if (!stepIn(rj, s.id)) return;
      if (full && (i === 2 || i === 6 || i === 11)) r.append(h('hr'));   // Joy (1–2) · Reja (3–6) · Detal (7–11) · Natija (12)
      const lk = this.locked(s), title = tr(s.title);
      const b = h('button', { class: `rb${lk ? ' locked' : ''}`, 'aria-label': `${s.n}. ${title}${lk ? ' — ' + lk : ''}`, title: `${s.n}. ${title}${lk ? '\n' + lk : ''}${this.siteStepOk(s) ? '' : '\n' + tr('Loyihani ochish')}`, 'data-step': s.id, 'data-paid': String(!this.siteStepOk(s)), 'aria-current': s === this.step ? 'step' : null, 'aria-expanded': s === this.step ? this.panelOpen : null, 'data-locked': !!lk, 'data-done': this.done(s), onclick: () => { if (s === this.step && this.panelOpen) { this.panelOpen = false; this.renderRail(); this.renderPanel(); } else this.go(s); } });
      b.append(svgIcon(s.icon), h('span', { class: 'n' }, s.n)); r.append(b);
    });
    if (innerWidth <= 760) { const q = r.querySelector<HTMLElement>('[aria-current=step]'); if (q) r.scrollLeft = q.offsetLeft - (r.clientWidth - q.offsetWidth) / 2; }   // telefonda qator yotiq: joriy qadam koʻrinib turadi
    this.renderToolbar();
  }
  /** pastdagi asboblar paneli: 5 asbob + bekor/qaytarish (7-qoida) */
  private renderToolbar(): void {
    const tb = this.el.tb; if (!tb) return; tb.replaceChildren();
    for (const [k, t, ic] of TOOLS) {
      const b = h('button', { class: 'rb tool', 'data-tool': k, 'aria-label': tr(t), title: tr(t), 'aria-pressed': this.mode === k, onclick: () => this.setMode(k) }); b.append(svgIcon(ic)); tb.append(b);
    }
    const canU = this.store.canUndo, canR = this.store.canRedo;
    const u = h('button', { class: 'rb', id: 'undo', disabled: !canU, 'aria-label': tr('Bekor qilish (Ctrl+Z)'), title: tr('Bekor qilish (Ctrl+Z)'), onclick: () => { this.lenta?.hozir(); this.store.undo(); } }); u.append(svgIcon(ICON.undo));
    const rd = h('button', { class: 'rb', id: 'redo', disabled: !canR, 'aria-label': tr('Qaytarish (Ctrl+Shift+Z)'), title: tr('Qaytarish (Ctrl+Shift+Z)'), onclick: () => this.store.redo() }); rd.append(svgIcon(ICON.redo));
    tb.append(h('span', { class: 'sepv' }), u, rd, this.buyruqBtn(true));
  }

  /* ---------- asboblar: tanlash, qoʻl, chizgʻich, kesim, pipetka ---------- */
  private mode: ToolMode = 'select';
  private copied: { use: Use; floors: number; nonRes: number; mat?: Mat; col?: string; base?: MatBase; roof?: Roof; roofUse?: RoofUse; rail?: Rail; parapet?: number; shade?: Shade; from: string } | null = null;
  private setMode(k: ToolMode): void {
    if (this.mode === 'measure' || this.mode === 'section') this.setTool(null);
    this.mode = this.mode === k && k !== 'select' ? 'select' : k;
    this.scene.setHand(this.mode === 'hand');
    if (this.mode === 'measure') this.setTool(new MeasureTool(this.scene, fmt));
    if (this.mode !== 'pipette') this.copied = null;
    this.renderToolbar(); this.renderToolPanel();
  }
  private renderToolPanel(): void {
    let el = this.el.stage.querySelector<HTMLElement>('.toolpanel');
    const S = this.scene.section;
    if (this.mode !== 'section' && this.mode !== 'pipette') { el?.remove(); return; }
    if (!el) { el = h('div', { class: 'toolpanel glassbar', role: 'toolbar' }); this.el.stage.append(el); }
    if (this.mode === 'pipette') {
      el.replaceChildren(h('b', {}, tr('Pipetka')), h('span', { class: 't-small', id: 'pipSt' }, this.copied ? tf('Nusxa: ${this.copied.from} — endi boshqa binolarni bosing (Esc — tugatish)', { 'this.copied.from': this.copied.from }) : tr('Namuna binoni bosing: funksiya, qavatlar, material, tom, parapet, quyosh himoyasi nusxalanadi')));
      return;
    }
    const z0 = S?.kind === 'h' ? S.z : 10, zT = h('b', { class: 'num' }, `${fmt(z0, 1)} m`);
    const zIn = range({ min: 1, max: 120, step: 0.5, value: z0, id: 'secZ', 'aria-label': tr('Kesim balandligi'), oninput: v => { this.scene.setSection({ kind: 'h', z: v }); zT.textContent = `${fmt(v, 1)} m`; } });
    el.replaceChildren(h('b', {}, tr('Kesim')),
      h('div', { class: 'seg sm' },
        h('button', { 'aria-pressed': S?.kind === 'h', id: 'secH', onclick: () => { this.setTool(null); this.scene.setSection({ kind: 'h', z: z0 }); this.renderToolPanel(); } }, tr('Gorizontal')),
        h('button', { 'aria-pressed': S?.kind === 'v', id: 'secV', onclick: () => { this.setTool(new SectionLineTool(this.scene, (a, b) => { this.scene.setSection({ kind: 'v', a, b }); this.setTool(null); this.renderToolPanel(); })); } }, tr('Vertikal (chizish)'))),
      S?.kind === 'h' ? h('div', { style: 'width:160px' }, zIn) : '', S?.kind === 'h' ? zT : '',
      S?.kind === 'v' ? h('button', { class: 'btn btn-sm', id: 'secSave', title: tr('Varaqlarda «Kesim va fasad» — atrof bilan'), onclick: () => this.addSection(S.a, S.b) }, tr('Varaqqa')) : '',
      h('button', { class: 'btn btn-sm', id: 'secOff', disabled: !S, onclick: () => { this.scene.setSection(null); this.renderToolPanel(); } }, tr('Olib tashlash')));
  }
  /** pipetka: namuna → boshqa binolarga */
  private pipette(id: string): void {
    const doc = this.store.doc, b = doc.buildings.find(x => x.id === id); if (!b) return;
    if (!this.copied) { this.copied = { use: b.use, floors: b.floors, nonRes: b.nonRes, mat: b.mat, col: b.col, base: b.base, roof: b.roof, roofUse: b.roofUse, rail: b.rail, parapet: b.parapet, shade: b.shade, from: `${useDef(b.use).name}, ${b.floors} qavat` }; this.renderToolPanel(); return; }
    const { from: _f, ...patch } = this.copied; void _f;
    this.run(() => this.store.dispatch({ type: 'updateBuilding', id, patch }));
  }

  /* ---------- oʻng tugma menyusi ---------- */
  /**
   * 03.11 (egasi: «parselni ushlaganda sichqoncha yonida kichik oynada funksiyalar chiqsin — chap panelni pastga aylantirish shart boʻlmasin»):
   * kvartal yoki parsel bosilganda kursor yonida funksiya tanlash oynasi; tanlansa — yopiladi. Esc yoki tashqariga bosish — yopadi.
   */
  private usePop(x: number, y: number, i: number): void {
    document.querySelector('.usepop')?.remove();
    if (this.step.id !== 'parsel') return;
    const b = this.plan().blocks[i]; if (!b) return;
    const groups = [...new Set(USES.map(u => u.group))];
    const m = h('div', { class: 'menu usepop', role: 'dialog', 'aria-label': `${this.unitName(i)} ${tr('funksiyasi')}` },
      h('div', { class: 'mh' }, `${this.unitName(i)} · ${fmt(b.area / 1e4, 2)} ga`),
      ...groups.map(g => h('div', { class: 'upg' }, h('span', { class: 'upl' }, tr(g)), h('div', { class: 'upc' }, ...USES.filter(u => u.group === g).map(u =>
        h('button', { class: 'uchip', 'data-use': u.id, 'aria-pressed': b.use === u.id, title: tr(u.name), onclick: () => { close(); this.setBlockUse(i, u.id); } },
          h('i', { style: `background:#${u.color.toString(16).padStart(6, '0')}` }), tr(USE_SHORT[u.id] ?? u.name)))))));
    document.body.append(m);
    const w = m.offsetWidth, hh = m.offsetHeight;
    m.style.left = `${Math.max(8, Math.min(x + 12, innerWidth - w - 8))}px`; m.style.top = `${Math.max(8, Math.min(y + 12, innerHeight - hh - 8))}px`;
    const onDown = (e: PointerEvent) => { if (!m.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    const close = () => { m.remove(); document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('keydown', onKey); };
    // 08.11 (CI: Esc ochilgandan darhol bosilsa oyna yopilmasdi): keydown — darhol (ochuvchi bosish faqat pointerdown ga taʼsir qiladi),
    // pointerdown — keyingi siklda (aks holda oynani ochgan bosishning oʻzi uni yopardi)
    document.addEventListener('keydown', onKey);
    setTimeout(() => { if (m.isConnected) document.addEventListener('pointerdown', onDown, true); }, 0);
    (m.querySelector('[aria-pressed="true"]') as HTMLElement | null ?? m.querySelector('.uchip') as HTMLElement | null)?.focus({ preventScroll: true });
  }

  private ctxMenu(x: number, y: number): void {
    document.querySelector('.cmenu')?.remove();
    const doc = this.store.doc, id = this.scene.pickBuilding(x, y), b = id ? doc.buildings.find(q => q.id === id) : null;
    const item = (t: string, fn: () => void, kbd = '', danger = false) => h('button', { class: danger ? 'd' : '', role: 'menuitem', onclick: () => { m.remove(); fn(); } }, h('span', {}, t), kbd ? h('span', { class: 'kbd' }, kbd) : '');
    const m = h('div', { class: 'menu cmenu', role: 'menu', oncontextmenu: (e: Event) => e.preventDefault() });
    const ob0 = !this.tool && this.mode === 'select' ? this.obyektTop(x, y) : null, buyruq = () => ob0 ? item('Buyruq berish…', () => this.qutiOch(ob0)) : '';
    const nM = this.marked.b.length + this.marked.c.length, rmN = doc.removed?.length ?? 0;
    const cid = !b && !this.tool ? this.scene.pickAnyContext(x, y) : null;
    if (this.tool) {
      // chizish paytida: tugatish, oxirgi nuqta, bekor qilish
      const key = (k: string) => { const t = this.tool; if (!t?.key) return; t.key(new KeyboardEvent('keydown', { key: k })); if (k === 'Escape') this.setTool(null); else if (this.tool) this.el.hint.textContent = this.tool.hint; };
      m.append(h('div', { class: 'mh' }, 'Chizish'),
        this.tool.commit ? item('Chizishni tugatish', () => this.endTool(), 'Enter') : '',
        item('Oxirgi nuqtani oʻchirish', () => key('Backspace'), 'Backspace'),
        h('hr'),
        item('Bekor qilish', () => key('Escape'), 'Esc', true));
    } else if (nM > 1) {
      m.append(h('div', { class: 'mh' }, `Tanlangan: ${nM} ta`), buyruq(),
        item('Tanlovni bekor qilish', () => this.setMarked([], []), 'Esc'),
        h('hr'),
        item(`Hammasini oʻchirish (${nM})`, () => this.deleteMarked(), 'Del', true));
    } else if (cid != null) {
      const ob = this.ctxMgr.current?.osm.buildings.find(x => x.id === cid), cu = doc.ctxUse?.[String(cid)];
      const setU = (u: 'turar' | 'noturar' | null) => this.run(() => this.store.dispatch({ type: 'setCtxUse', ids: [cid], use: u }));
      m.append(h('div', { class: 'mh' }, `Atrofdagi bino (OSM)${ob ? ` · ${ob.kind}` : ''}${cu ? ` · ${cu === 'turar' ? 'turar joy' : 'noturar'}` : ''}`),
        buyruq(),
        item('Tanlash', () => this.setMarked([], [cid])),
        // 01.11 (egasi): vazifasi nomaʼlum OSM binosiga qoʻlda turar joy yoki noturar belgisi (79-band masofalari uchun)
        item('Vazifasi: turar joy', () => setU('turar')),
        item('Vazifasi: noturar', () => setU('noturar')),
        cu ? item('Vazifasi: OSM boʻyicha', () => setU(null)) : '',
        item('Tanlovga qoʻshish', () => this.setMarked(this.marked.b, [...this.marked.c, cid]), 'Shift'),
        rmN ? item(`Olib tashlanganlarni qaytarish (${rmN})`, () => this.restoreRemoved()) : '',
        h('hr'),
        item('Sahnadan olib tashlash', () => { this.setMarked([], [cid]); this.deleteMarked(); }, 'Del', true));
    } else if (b) {
      const sel = () => { this.sel = b.id; this.scene.select(b.id); };
      m.append(h('div', { class: 'mh' }, `${useDef(b.use).name} · ${b.floors} qavat`), buyruq(),
        item('Tahrirlash', () => { sel(); this.inspTab = 'hajm'; this.renderAll(); }),
        item('Qavat qoʻshish', () => this.run(() => this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { floors: b.floors + 1 } })), '+'),
        item('Qavat olib tashlash', () => this.run(() => this.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { floors: Math.max(1, b.floors - 1) } })), '−'),
        item('Qavatlar va terrasa…', () => { sel(); this.inspTab = 'qavat'; this.renderAll(); }, 'PgUp'),
        item('Fasad va tom…', () => { sel(); this.lookTarget = 'sel'; this.go(STEPS.find(x => x.id === 'fasad')!); }),
        !this.bkBor || this.bkNega(b) ? '' : item(tr('Binokorda ochish'), () => this.openBinokor(b.id)),
        h('hr'),
        item('Uslubni nusxalash (pipetka)', () => { this.mode = 'pipette'; this.copied = null; this.renderToolbar(); this.pipette(b.id); }, 'I'),
        this.copied ? item(`Uslubni qoʻyish (${this.copied.from})`, () => this.pipette(b.id)) : '',
        item('Nusxa (yoniga)', () => { sel(); this.renderAll(); (this.el.stage.querySelector('#iDup') as HTMLButtonElement | null)?.click(); }),
        item('Yaqinlashtirish', () => this.scene.frameBuilding(this.store.doc, b.id), 'F'),
        h('hr'),
        item('Oʻchirish', () => this.store.dispatch({ type: 'removeBuilding', id: b.id }), 'Del', true));
    } else {
      const gp = this.scene.pick(x, y);
      m.append(h('div', { class: 'mh' }, 'Sahna'), buyruq(),
        this.step.id === 'uchastka' && gp ? item('Loyiha markazini shu yerga koʻchirish', () => this.goTo({ name: 'Xaritada tanlangan joy', detail: '', at: frame(doc.origin).toGeo(gp) }, null)) : '',
        item('Loyihani koʻrsatish', () => this.scene.frameDoc(this.store.doc)),
        this.scene.isolated ? item('Izolyatsiyadan chiqish', () => this.setIso(null)) : this.blockIndexAt(gp) != null ? item('Dahani izolyatsiya qilish', () => this.setIso(this.blockIndexAt(gp))) : '',
        item('Chizgʻich', () => this.setMode('measure'), 'M'),
        item('Kesim', () => this.setMode('section'), 'S'),
        rmN ? item(`Olib tashlangan atrof binolarini qaytarish (${rmN})`, () => this.restoreRemoved()) : '',
        this.scene.section ? item('Kesimni olib tashlash', () => { this.scene.setSection(null); this.renderToolPanel(); }) : '',
        item('Sahna rasmi (PNG)', () => download(`${safe(doc.name)}.png`, this.scene.snapshot())));
    }
    document.body.append(m);
    const w = m.offsetWidth, hh = m.offsetHeight; m.style.left = `${Math.min(x, innerWidth - w - 8)}px`; m.style.top = `${Math.min(y, innerHeight - hh - 8)}px`;
    const off = (e: Event) => { if (e.type === 'keydown' && (e as KeyboardEvent).key !== 'Escape') return; m.remove(); document.removeEventListener('pointerdown', off, true); document.removeEventListener('keydown', off); };
    document.addEventListener('keydown', off); setTimeout(() => document.addEventListener('pointerdown', (e: PointerEvent) => { if (!m.contains(e.target as Node)) off(e); }, { capture: true, once: true }), 0);
  }

  go(s: StepDef): void {
    if (!this.siteStepOk(s)) { void siteGate(this.store.doc.id, this.siteHa()).then(ok => { if (ok) this.go(s); }); return; }
    if (needsLogin(s.id)) { void ensureLogin(s.id, tf('«${t}» va keyingi qadamlarda ishlash uchun kiring. Hisob bepul.', { t: tr(s.title) })).then(ok => { if (ok) this.go(s); }); return; }
    if (this.locked(s) && s.phase > BUILT_PHASE) { toast(`«${s.title}» — ${this.locked(s)}`); }
    else if (this.locked(s)) { toast(this.locked(s)!); return; }
    if (this.sframe) this.endFrame();
    document.querySelector('.usepop')?.remove(); this.setTool(null); this.step = s; this.panelOpen = true; this.scene.setPvStep(s.id === 'hajm' && !this.sahna); this.scene.setPadsOn(s.id === 'muhandis', s.id === 'muhandis' && !this.grd.on); track(`mr/step/${s.id}`, true);
    if (!this.last) void this.recompute();   // 11.11 (L2/L4): natija yoʻq qolgan boʻlsa — qadam almashganda qayta hisob
    if (this.korinishIz && this.korinishIz.qadam !== s.id) this.korinishIz = null;   // qadam almashdi — oq chizma odatdagidek
    if (s.id !== 'quyosh' && !this.sahna) this.scene.setLiveShadows(false);
    if (s.id !== 'quyosh') this.windLiveOff(); else if (this.windLiveOn) void this.windLiveRun();   // 17.12 jonli shamol — faqat shu qadamda   // L9: jonli soyalar faqat «Quyosh va shamol» qadamida (07.12: va taqdimot rejimida)
    this.closePop(); if (this.el.drawer.dataset.kind === 'section') this.el.drawer.hidden = true;   // oldingi qadamning ochiq oynalari yopiladi
    if (s.id !== 'kocha' && this.selStreet) { this.selStreet = null; this.scene.selectStreet(null); }
    if (s.id !== 'uchastka' && this.selLimit) { this.selLimit = null; this.scene.selectLimit(null); }   // 09.12: tanlangan cheklov pardasi faqat 1-qadamda
    if (s.id !== 'kocha' && this.osmPick) { this.osmPick = null; this.scene.setPreview([]); }
    if (s.id !== 'kocha') { this.tugId = null; this.selVtx = null; this.tugun?.yopil(); this.tugun = null; }
    if (s.id !== 'kocha' && this.mkSel != null) { this.mkSel = null; this.scene.setRoadFocus(null); this.el.scene.querySelector('#mkTag')?.remove(); }   // 11.12: koʻcha pardasi faqat 2-qadamda
    if (s.id !== 'xizmat') this.scene.setNetMap(null); else if (this.svc.res) this.showSvc();
    if (s.id === 'kocha') this.showRedLines();
    if (s.id !== 'muhandis' && this.grd.on) { this.grd.on = false; this.scene.setGroundMap(null); }   // yer ishlari qatlami faqat oʻz qadamida
    if (s.id !== 'iqtisod') this.scene.setFocusAreas(null);   // 11.12: smetadagi obodonlashtirish guruhi — faqat 11-qadamda
    if (s.id !== 'parsel' && s.id !== 'hajm' && this.selBlock != null) { this.selBlock = null; this.scene.selectBlock(null); }
    this.renderAll();
  }

  /** «Tugatish» tugmasi: chizilgan nuqtalar saqlanadi, keyin asbob oʻchadi */
  private endTool(): void { this.tool?.commit?.(); this.setTool(null); }
  private setTool(t: Tool | null): void {
    if (t) this.quti?.yop();
    this.tool?.cancel(); this.tool = t; this.scene.setSnapMark(null); if (!t) this.limDraw = null; else this.tugId = null;
    /* chizish rejada aniq: sharq–shimol oʻqlari ekran oʻqlari bilan mos */
    if (t && this.scene.view !== 'plan' && !(t as { anyView?: boolean }).anyView) this.setView('plan');
    this.el.hint.hidden = !t; if (t) this.el.hint.textContent = t.hint;
    // 22.12: chizish tugasa — oxirgi chizilgan koʻcha tanlanadi, profili oʻsha joyning oʻzida ochiladi
    const y = t ? null : this.yangiSt; this.yangiSt = null;
    if (y && this.step.id === 'kocha' && this.store.doc.streets.some(x => x.id === y)) this.pickStreet(y); else this.renderPanel();
  }
  private yangiSt: string | null = null;

  /** chap panel: faol qadamni qayta bossa — yopiladi, yana bossa — ochiladi */
  private panelOpen = true;
  /** ochilgan <details> (id li) panel qayta chizilganda ham ochiq qoladi */
  private openDet = new Set<string>();
  private rectWH: [number, number] = [120, 100];
  private keepDetails(root: HTMLElement): void {
    // 23.12: id siz boʻlimlar ham — oʻzgarishdan keyin yopilib qolib, panelni yuqoriga siljitardi
    detKalit(root).forEach((id, d) => {
      const k = d.id ? id : `${this.step.id}|${id}`; if (this.openDet.has(k)) { d.open = true; d.classList.add('ochiq-edi'); }   // avvaldan ochiq boʻlim qayta chizilganda ochilish animatsiyasi takrorlanmaydi (panel miltillardi)
      d.addEventListener('toggle', () => { if (d.open) this.openDet.add(k); else { this.openDet.delete(k); d.classList.remove('ochiq-edi'); } });
    });
  }
  /** 07.12 (qobiq 1b, I3): panel va qadamlar ustunini yigʻish / ochish (Tab, sarlavhadagi tugma, qadam chipi) */
  private togglePanel(open: boolean): void { this.panelOpen = open; this.railShut = !open; this.closePop(); this.renderRail(); this.renderPanel(); }
  /** Tab / sarlavhadagi tugma bilan yigʻilgan — qadamlar ustuni ham yashirin (faol qadamni railda qayta bosish — faqat panel, avvalgidek) */
  private railShut = false;
  /** Panel yigʻilganda pastki chapda: «5 · Hajmlar · Tab — panelni ochish»; bosilsa panel ochiladi */
  private syncStepChip(shut: boolean): void {
    let c = this.el.stage?.querySelector<HTMLElement>('#stepChip') ?? null;
    if (!shut || this.sahna) { c?.remove(); return; }
    if (!c) { c = h('button', { type: 'button', class: 'stepchip', id: 'stepChip', onclick: () => this.togglePanel(true) }); this.el.stage.append(c); }
    c.title = `${tr('Panelni ochish')} (Tab)`;   // lugʻatdagi mavjud kalitlar (ochiq #902 lugʻatga tegadi — yangi kalit qoʻshilmadi)
    c.replaceChildren(h('b', {}, `${this.step.n} · ${tr(this.step.title)}`), h('span', { class: 'mono' }, `Tab — ${tr('Panelni ochish')}`));
  }
  /** Panel qayta chizilganda aylantirish joyi (ui/skrol.ts) */
  private skrol0: PanelSkrol | null = null;
  private get skrol(): PanelSkrol { if (this.skrol0?.panel !== this.el.panel) this.skrol0 = new PanelSkrol(this.el.panel); return this.skrol0!; }
  private panelKalit(): string { const d = this.el.panel.dataset; return d.mode === 'bino' ? `bino|${d.bid}|${d.itab}` : `${d.mode}|${d.step}`; }
  private renderPanel(): void { withPN(this.normSet(), () => this.renderPanel0()); }
  /** kompas klaviatura bilan boshqarilayotganda panel qayta chizilsa (masalan, koʻrsatkichlar hisoblanib boʻlgach, ~120 ms keyin), eski kompas olib tashlanadi va fokus sahifaga tushadi — keyingi tugma ishlamay qolardi */
  private renderPanel0(): void {
    const kompas = document.activeElement?.id === 'gridAng' && this.el.panel.contains(document.activeElement);
    this.renderPanel1();
    if (kompas && (!document.activeElement || document.activeElement === document.body)) document.getElementById('gridAng')?.focus({ preventScroll: true });
    if (this.planshet) queueMicrotask(() => this.planshet?.yangila());
  }
  private renderPanel1(): void {
    { const k = this.el.panel.querySelector<HTMLElement>('#gridAng.on'); if (k) { k.onlostpointercapture = () => this.renderPanel(); return; } }   // kompas sudralyapti: panel qoʻyib yuborilgach qayta chiziladi, aks holda sudrash uzilib qoladi (xarita yuklanayotganda sezilardi)
    this.buyruq?.tanlov();   // sahnadagi tanlov — buyruq qamrovi
    this.panelDirty = false; this.lentaPan = !!this.lentaKocha();
    queueMicrotask(() => { this.syncCArea(); this.lentaSync(); this.tugunSync(); });
    this.showAptBoxes(); this.syncBTools(); this.syncHandles();
    if (this.sframe) { this.el.panel.classList.remove('shut'); this.root?.classList.remove('pshut'); this.renderFramePanel(); return; }
    const shut = !this.panelOpen && !this.inspOn(); this.el.panel.classList.toggle('shut', shut); this.root?.classList.toggle('pshut', shut);
    if (!shut) this.railShut = false;
    this.root?.classList.toggle('rshut', shut && this.railShut); this.syncStepChip(shut && this.railShut);
    if (this.houseBig && (this.inspOn() || this.step.id !== 'kvartira')) { this.houseBig = false; this.houseBigOverlay(); }
    if (this.inspOn()) { this.renderInspector(); return; }
    const s = this.step, i = STEPS.indexOf(s), p = this.el.panel;
    // shu qadam qayta chizilsa (bino tanlash, qavat) — panel aylantirish joyi saqlanadi
    this.skrol.oldin(this.panelKalit(), `step|${s.id}`);
    // 03.11 (audit): hisob tugab panel qayta chizilganda yozilayotgan maydon fokusini yoʻqotmasin — aks holda kiritilayotgan raqam
    // (masalan uchastka eni) hech qayerga tushmaydi va sukut qiymati qoladi (generator «har xil natija» berishining sababi shu edi)
    const ae = document.activeElement as HTMLInputElement | null, focus = p.dataset.step === s.id && ae && p.contains(ae) && ae.id && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')
      ? { id: ae.id, v: ae.value, a: (() => { try { return ae.selectionStart; } catch { return null; } })(), b: (() => { try { return ae.selectionEnd; } catch { return null; } })() } : null;
    p.dataset.mode = 'step'; p.dataset.step = s.id;
    if (this.scene.selFloor != null) this.scene.setSelFloor(null);
    if (!this.sel) this.dragMode = 'auto';
    const prev = STEPS[i - 1], next = STEPS[i + 1];
    const body = h('div', { class: 'body' });
    const lk = s.phase > BUILT_PHASE ? this.locked(s) : null;
    if (lk) body.append(h('div', { class: 'locked' }, tf('Bu qadam ${s.phase}-bosqichda quriladi. Reja va darvoza shartlari — «Yadro arxitekturasi» hujjatida.', { 's.phase': s.phase })));
    else this.panelBody(s, body);
    this.keepDetails(body);
    clampLong(body, this.clampOpen);
    p.replaceChildren(
      h('header', {}, h('div', { class: 'sp-step' }, h('span', {}, tf('${s.n}-qadam / ${t}', { 's.n': s.n, t: STEPS.length })), h('span', { class: 'sp-prog' }, h('i', { style: `width:${Math.round(s.n / STEPS.length * 100)}%` })),
        // 07.12 (qobiq 1b, I3): panelni yigʻish — sahna toʻliq kenglikda; ochish — pastki chapdagi qadam chipi yoki Tab
        h('button', { type: 'button', class: 'ib sm phide', id: 'panelHide', title: `${tr('Panelni yigʻish')} (Tab)`, 'aria-label': `${tr('Panelni yigʻish')} (Tab)`, onclick: () => this.togglePanel(false) }, svgIcon(IC.back))), this.rejimSlot, h('h2', {}, tr(s.title)), this.owners.mount(s.id, s.n), leadEl(tr(s.leadIntl && this.normSet() !== 'UZ' ? s.leadIntl : s.lead))),
      body,
      h('footer', {},
        h('button', { class: 'btn', disabled: !prev, onclick: () => prev && this.go(prev) }, ...icl(IC.back, tr('Oldingi'))),
        // 03.12 (audit): oxirgi qadamda oʻchiq qora «Keyingi» oʻrniga — «Tayyor», loyihalar roʻyxatiga qaytadi (loyiha avtomatik saqlanadi)
        next ? h('button', { class: 'btn primary', onclick: () => this.go(next) }, tr('Keyingi'), svgIcon(IC.next))
          : h('button', { class: 'btn primary', id: 'stepDone', title: tr('Loyihalar'), onclick: () => this.onExit() }, ...icl(IC.check, tr('Tayyor')))));
    this.skrol.keyin();
    if (focus) {
      const el = p.querySelector<HTMLInputElement>(`#${CSS.escape(focus.id)}`);
      if (el && !el.disabled) {
        if (el.value !== focus.v) { el.value = focus.v; el.dispatchEvent(new Event('input', { bubbles: true })); }
        el.focus({ preventScroll: true });
        try { if (focus.a != null && focus.b != null) el.setSelectionRange(focus.a, focus.b); else { const v = el.value; el.value = ''; el.value = v; } } catch { const v = el.value; el.value = ''; el.value = v; }   // number input: kursor oxirga
      }
    }
  }

  private panelBody(s: StepDef, body: HTMLElement): void {
    const doc = this.store.doc;
    if (s.id === 'uchastka') {
      // 1-qadam (27.10: «Hudud» + «Uchastka»): Joy → Chegara → Kirish va yoʻllar
      // 11.11 (egasi, kanvas «Me'yorlar to'plami — interfeys maketi», 5–6-doskalar): yigʻiladigan boʻlimlar — bitta boʻlim ochiq,
      // qolganlari bir qatorlik xulosa bilan. Testlar umumiy sozlamasi (tests/e2e/fx.ts) «mr-acc»=0 qoʻyadi — eski koʻrinish (hammasi ochiq)
      if (this.accOn()) { this.uchAccordion(body); return; }
      const sec = (n: number, t: string, id: string) => h('div', { class: 'stepsec', id }, h('b', {}, String(n)), h('span', {}, tr(t)));
      body.append(sec(1, 'Joy', 'secJoy')); this.hududPanel(body);
      body.append(sec(2, 'Chegara', 'secSite')); this.uchastkaPanel(body);
      if (this.store.doc.site) { body.append(sec(3, 'Kirish va yoʻllar', 'secAccess')); body.append(this.accessBlock()); }
      // 11.11 (egasi): meʼyorlar toʻplami cheklovlardan oldin — SMZ, ELU, qabriston buferi tanlangan toʻplamga bogʻliq
      if (this.store.doc.site) { body.append(sec(4, 'Meʼyorlar toʻplami', 'secNorms')); body.append(this.normsBlock()); }
      if (this.store.doc.site) { body.append(sec(5, 'Mavjud holat va cheklovlar', 'secLimits')); body.append(this.limitsBlock()); }
    }
    if (s.id === 'hajm') this.hajmPanel(body);
    if (s.id === 'kocha') this.kochaPanel(body);
    if (s.id === 'quyosh') { this.quyoshPanel(body); body.append(this.mapTiles(['issiq'])); }
    if (s.id === 'fasad') this.fasadPanel(body);
    if (s.id === 'kvartira') this.kvartiraPanel(body);
    if (s.id === 'xizmat') { this.xizmatPanel(body); body.append(this.mapTiles(['kor', 'kor0'])); }
    if (s.id === 'parsel') this.parselPanel(body);
    if (s.id === 'yashil') this.yashilPanel(body);
    if (s.id === 'muhandis') { this.muhandisPanel(body); body.append(this.mapTiles(['hand', 'twi'])); }
    if (s.id === 'iqtisod') { this.stagesBlock(body); this.costPanel(body); }   // 08.12: alohida qadam (navbatlar → smeta / TIA → tushum → SWOT)
    if (s.id === 'tekshiruv') body.append(this.register());
    if (s.id === 'eksport') {
      // 14.11 (audit «Eksport» doskasi): 3 guruh — Taqdimot · Chizma va BIM · Maʼlumot; narx — tugmaning oʻzida (28.10 qarori);
      // keyin «Boshqa xizmatda davom ettirish». id lar oʻzgarmagan.
      const keep = new Set(doc.keep);
      /** 14.12 (egasi): eksport — interfeys tilida; oʻzbekchada avvalgi nomlar (undefined) */
      const expT = () => (getLang() === 'uz' ? undefined : tr), safeT = (k: string) => (getLang() === 'uz' ? k : safe(tr(k === 'toliq' ? 'toʻliq' : k)));
      // 11.12 (egasi): har qatorda — faylni qaysi dasturlar ochadi (logotiplar, ustiga borsa nomi)
      const appIcon = (a: App) => a.path
        ? h('span', { class: 'ex-app', title: a.t, 'aria-label': a.t, style: `display:inline-flex;width:16px;height:16px;color:${a.hex}`, html: `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="${a.path}"/></svg>` })
        : h('span', { class: 'ex-app', title: a.t, 'aria-label': a.t, style: `display:inline-flex;align-items:center;justify-content:center;min-width:16px;height:16px;padding:0 3px;border-radius:4px;background:${a.hex};color:#fff;font:700 8.5px/1 var(--mono, monospace);letter-spacing:-.02em` }, a.mono!);
      const apps = (fmtL: string) => { const ids = OPENS[fmtL.split(/[\s·]/)[0].toLowerCase().replace(/\d+$/, '')] ?? []; return ids.length ? h('span', { class: 'ex-apps', style: 'display:flex;flex-wrap:wrap;gap:5px;margin-top:5px', title: tr('Qaysi dasturlarda ochiladi') }, ...ids.map(x => appIcon(APPS[x]))) : ''; };
      const row = (id: string, icon: string, k: string, sub: string, fmtL: string, item: string, act: () => void) => h('div', { class: 'li' }, svgIcon(icon), h('span', { class: 'k' }, k, sub ? h('span', { class: 'sub' }, sub) : '', apps(fmtL)), h('span', { class: 'norm' }, fmtL),
        h('button', { class: 'btn btn-ghost btn-sm ex-dl', id, 'aria-label': `${tr('Yuklab olish')}: ${k} (${fmtL})`, title: tr('Yuklab olish'), onclick: act }, this.itag(item), svgIcon(DL)));
      // 10.12 (egasi: «OBJ 0 bayt»): sahnada hajm yoʻq boʻlsa — boʻsh fayl oʻrniga tushunarli xabar
      // 10.12 (egasi: «OBJ 0 bayt»): loyihada hajm yoʻq boʻlsa — boʻsh fayl oʻrniga tushunarli xabar; atrofdagi (OSM) binolar — «atrof bilan» variantida
      const empty3d = (): false => { toast(this.scene.hasContext ? tr('Loyihada hali 3D hajm yoʻq. Atrofdagi binolar kerak boʻlsa — «3D model atrof bilan» ni tanlang') : tr('Sahnada hali 3D hajm yoʻq — avval uchastka va binolarni qoʻshing')); return false; };
      const has3d = (ctx: boolean): boolean => this.scene.hasModel || (ctx && this.scene.hasContext) || empty3d();
      const glb = (ctx: boolean) => () => void (has3d(ctx) && this.scene.exportGLB(ctx).then(b => download(`${safe(doc.name)}${ctx ? '_atrof' : ''}.glb`, b)).catch(e => toast(`GLB: ${(e as Error).message}`)));
      const obj = (ctx: boolean) => () => void (has3d(ctx) && this.scene.exportOBJ(ctx).then(t => { if (!/^v /m.test(t)) { empty3d(); return; } download(`${safe(doc.name)}${ctx ? '_atrof' : ''}.obj`, t, 'text/plain'); }).catch(e => toast(`OBJ: ${(e as Error).message}`)));
      const CUBE = '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5"/>', IMG = '<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 8.5h.01"/>';
      const svc = (id: string, name: string, title: string, act: (el: Element) => void) => h('button', { class: 'btn grow', id, 'data-svc': id.slice(2).toLowerCase(), title: tr(title), onclick: (e: Event) => act(e.currentTarget as Element) }, h('i', { class: 'bl' }), tr(name));
      body.append(
        h('div', { class: 'glabel' }, h('span', {}, tr('Taqdimot'))),
        h('div', { class: 'group' },
          row('exGx', IMG, tr('Varaqlar'), tr('bosh reja, zonalash… · har varaq'), 'SVG · PNG', 'mr.sheet', () => { this.rememberAxo(); this.openGraphics(); }),
          row('exCh', '<path d="M4 4h16v16H4zM8 15l3-3 2 2 3-4"/>', tr('Chizmadon albomi'), tr('erkin varaqlar, diagrammalar, namunalar'), 'PDF · PPTX', 'chz.album', () => this.openCh()),
          row('exPdf', '<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h4"/>', tr('Meʼyoriy hisobot'), tr('koʻrinishlar, TEP, reyestr — yangi oynada'), 'PDF', 'free', () => this.openReport()),
          row('exAi', '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>', tr('Illustrator: bosh reja'), tr('qatlamli'), 'SVG', 'mr.sheet', () => downloadIllustrator(this.store.doc, this.sheetCtx()))),
        h('div', { class: 'glabel' }, h('span', {}, tr('Chizma va BIM'))),
        h('div', { class: 'group' },
          row('exDxf', '<path d="M4 4h16v16H4zM4 12h16M12 4v16"/>', tr('Reja va hajmlar'), tr('mahalliy metr, qatlamlar'), 'DXF', 'mr.dxf', () => download(`${safe(doc.name)}.dxf`, toDxf(this.store.doc, this.scene.inSite.filter(b => keep.has(b.id)), expT()), 'application/dxf')),
          // 14.12 (egasi: «faqat liniya chiqyapti … yana bitta export barcha layerlar bilan»): sahnadagi kabi — toʻldirma, atrof, kadastr, bosh reja, cheklovlar
          row('exDxfFull', '<path d="M4 4h16v16H4zM4 12h16M12 4v16M4 4l8 8M12 12l8 8"/>', tr('Reja — barcha qatlamlar'), tr('toʻldirma, atrof, kadastr, bosh reja, cheklovlar'), 'DXF', 'mr.dxf', () => void toDxfFull({ doc: this.store.doc, ctx: this.sheetCtxFull(), kept: this.scene.inSite.filter(b => keep.has(b.id)), t: tr })
            .then(s => download(`${safe(doc.name)}_${safeT('toliq')}.dxf`, s, 'application/dxf')).catch(e => toast(`DXF: ${(e as Error).message}`))),
          row('exIfc', '<path d="M5 21V8l7-4 7 4v13M10 21v-5h4v5M3 21h18"/>', 'BIM', 'ArchiCAD, Revit', 'IFC4', 'mr.ifc', () => download(`${safe(doc.name)}.ifc`, toIfc(this.store.doc), 'application/x-step')),
          row('exGlb', CUBE, tr('3D model'), 'Blender, SketchUp, Rhino', 'GLB', 'mr.glb', glb(false)),
          row('exObj', CUBE, tr('3D model'), '', 'OBJ', 'mr.glb', obj(false)),
          this.scene.hasContext ? row('exGlbCtx', CUBE, tr('3D model atrof bilan'), '', 'GLB', 'mr.glb', glb(true)) : '',
          this.scene.hasContext ? row('exObjCtx', CUBE, tr('3D model atrof bilan'), '', 'OBJ', 'mr.glb', obj(true)) : ''),
        h('div', { class: 'glabel' }, h('span', {}, tr('Maʼlumot'))),
        h('div', { class: 'group' },
          row('exXlsx', '<path d="M4 5h16v14H4zM4 10h16M4 15h16M10 5v14"/>', tr('TEP va reyestr'), tr('TEP · Smeta · Binolar · Reyestr · Maʼlumot'), 'XLSX', 'mr.tik', () => download(`${safe(doc.name)}_TEP.xlsx`, new Blob([this.tepXlsx() as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))),
          row('exPng', IMG, tr('Sahna rasmi'), '', 'PNG', 'mr.png', () => download(`${safe(doc.name)}.png`, this.scene.snapshot())),
          row('exJson', '<path d="M6 3h8l5 5v13H6zM14 3v5h5"/>', tr('Loyiha fayli'), tr('boshqa kompyuterda «Fayldan ochish»'), 'JSON', 'free', () => void this.ul.exportData(this.store.doc).then(L => download(`${safe(doc.name)}.archemistry.json`, exportJSON(this.store.doc, L))))),
        h('div', { class: 'glabel' }, h('span', {}, tr('Boshqa xizmatda davom ettirish'))),
        h('div', { class: 'row ex-svc', style: 'flex-wrap:wrap' },
          svc('exKs', 'Koʻchasoz', 'Koʻcha kesimi, harakat va YHQ tekshiruvi', el => void this.saver.flush().finally(() => otishTo('ks', svcHref('./kochasoz.html', doc.id), el))),
          svc('exJoy', 'Joyshunos', 'Loyiha modeli Joyshunos aksonometriyasida: quyosh yoʻli, soyalar, shamol va atrof bilan', () => void (async () => {
            // 18-band: funksiya ranglarida va soddalashtirilgan (fasad tafsilotisiz) — Joyshunosda rangli, yorugʻ
            const sc = this.scene, prevD = sc.detail;
            sc.setStyle('funksiya'); sc.setDetail(false);
            try {
              const b = await sc.exportGLB(false);
              await cachePut('joy-inbox', { name: `${safe(doc.name)}.glb`, buf: await b.arrayBuffer(), origin: doc.origin, colors: true });
              zanjirYoz(doc.id, { tur: 'model_3d', dan: 'mr', ga: 'joy', nom: tr('Loyiha modeli (GLB)'), payload: { updated: doc.updated } });
              otishShu('joy', svcHref('./joyshunos.html#/axo', doc.id));
            } finally { sc.setLook(this.styleEff); sc.setDetail(prevD); }
          })().catch(e => toast(`Joyshunos: ${(e as Error).message}`))),
          svc('exRen', 'Render', 'Joriy 3D koʻrinish (kamera, uslub, quyosh) Render studiyasida asos rasm boʻladi — AI render, referenslar bilan', el => this.renPick(el))),
        h('details', { class: 'how' }, h('summary', {}, svgIcon(IC.info), tr('Fayllar haqida')), h('div', {}, tr('Hisobot — yangi oynada: koʻrinishlar, TEP, meʼyoriy reyestr va taxminlar; «PDF saqlash» tugmasi A4 formatida saqlaydi. Excel — TEP, binolar va reyestr varaqlari. Kvartiralar va xizmatlar natijalari — tegishli qadamda hisoblangan boʻlsa qoʻshiladi. Loyiha fayli — toʻliq nusxa: boshqa kompyuterda «Fayldan ochish» bilan ochiladi. DXF — mahalliy metrda (markaz koordinatasi faylda yozilgan), qatlamlar: uchastka, qizil chiziqlar, kvartallar funksiya boʻyicha, binolar balandligi bilan (AutoCAD/ArchiCAD da 3D). GLB — Blender, SketchUp, Rhino, ArchiCAD ochadi. OBJ — har qanday 3D dastur (Rhino, SketchUp, 3ds Max). IFC4 — har seksiya IfcBuilding, har qavat IfcBuildingStorey va hajm (IfcBuildingElementProxy), «Archemistry_Bino» xususiyatlari: funksiya, qavatlar, GFA, material, tom; uchastka WGS84 koordinatasi bilan.'))));
    }
  }

  /* ---------- Varaq ramkasi (MR-Varaqlar-V3): xaritada joylash → «Varaqni ochish» ---------- */
  private sframe: { o: SheetOpts; dim: boolean; north: boolean; idx: number | null } | null = null;
  private frameDrag: { mode: 'move' | 'rot' | 'scale'; p0: XY; c0: XY; rot0: number; d0: number; s0: number } | null = null;
  private frameOff: (() => void) | null = null;
  private startFrame(idx: number | null = null): void {
    this.quti?.yop();
    this.rememberAxo();   // 17.12: ramka rejimi kamerani rejaga moslaydi — sahnadagi akso burchagi oldin eslab qolinadi (varaq shu burchakni oladi)
    if (needsLogin()) { void ensureLogin(undefined, 'Varaqlar bilan ishlash uchun kiring. Hisob bepul.').then(ok => { if (ok) this.startFrame(idx); }); return; }
    const doc = this.store.doc, fr = frame(doc.origin);
    const base = idx != null && doc.sheets?.[idx] ? normSheet(doc.sheets[idx].opts) : normSheet({ ...(doc.sheets?.[0]?.opts ?? {}), kind: 'zona', stamp: {} });
    let c = base.center;
    if (!c) { const pts = [...(doc.site?.rings[0] ?? []), ...doc.buildings.flatMap(b => b.footprint)].map(fr.toLocal); c = pts.length ? [(Math.min(...pts.map(p => p[0])) + Math.max(...pts.map(p => p[0]))) / 2, (Math.min(...pts.map(p => p[1])) + Math.max(...pts.map(p => p[1]))) / 2] : [0, 0]; }
    if (base.paper === 'fit') base.paper = 'A1';
    if (!base.scale) { const ha = doc.site ? Math.abs(area(doc.site.rings[0].map(fr.toLocal))) / 1e4 : 1; base.scale = recommendScale(ha, base.kind).scale;
      // 05.12 (qayta sinov 46): maydon boʻyicha tavsiya (≤ 15 ga — 1:1000) uchastka qutisi ramkaga sigʻmasa — keyingi standart masshtab
      const sp = (doc.site?.rings[0] ?? []).map(fr.toLocal);
      if (sp.length) { const w = Math.max(...sp.map(p => p[0])) - Math.min(...sp.map(p => p[0])), hh = Math.max(...sp.map(p => p[1])) - Math.min(...sp.map(p => p[1])), L = sheetLayout(base);
        const fit = (sc: number) => w * 1.08 <= L.vw * sc / 1000 && hh * 1.08 <= L.vh * sc / 1000;
        if (!fit(base.scale)) base.scale = SCALES.find(sc => sc > base.scale && fit(sc)) ?? base.scale; } }
    this.sframe = { o: { ...base, center: c, rot: base.rot ?? 0 }, dim: true, north: !(base.rot), idx };
    this.setTool(null); this.closePop();
    if (!this.frameOff) {
      const host = this.el.scene;
      const down = (e: PointerEvent) => {
        const F = this.sframe; if (!F || e.button !== 0) return;
        const p = this.scene.pick(e.clientX, e.clientY); if (!p) return;
        const g = this.frameGeom(); if (!g) return;
        const loc = (q: XY): XY => { const dx = q[0] - g.c[0], dy = q[1] - g.c[1]; return [dx * Math.cos(-g.rot) - dy * Math.sin(-g.rot), dx * Math.sin(-g.rot) + dy * Math.cos(-g.rot)]; };
        const u = loc(p), tolM = Math.max(6, g.w / 40);
        const knob: XY = [0, g.h / 2 + Math.max(10, g.h * 0.06)];
        const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].some(([a, b]) => Math.hypot(u[0] - a * g.w / 2, u[1] - b * g.h / 2) < tolM);
        let mode: 'move' | 'rot' | 'scale' | null = null;
        if (!F.north && Math.hypot(u[0] - knob[0], u[1] - knob[1]) < tolM) mode = 'rot';
        else if (corner) mode = 'scale';
        else if (Math.abs(u[0]) <= g.w / 2 && Math.abs(u[1]) <= g.h / 2) mode = 'move';
        if (!mode) return;
        e.stopPropagation(); e.preventDefault(); host.setPointerCapture(e.pointerId); this.scene.setOrbit(false);
        this.frameDrag = { mode, p0: p, c0: [...g.c] as XY, rot0: g.rot, d0: Math.hypot(p[0] - g.c[0], p[1] - g.c[1]), s0: F.o.scale };
      };
      const move = (e: PointerEvent) => {
        const D = this.frameDrag, F = this.sframe; if (!D || !F) return;
        const p = this.scene.pick(e.clientX, e.clientY); if (!p) return;
        if (D.mode === 'move') F.o.center = [D.c0[0] + p[0] - D.p0[0], D.c0[1] + p[1] - D.p0[1]];
        else if (D.mode === 'rot') { const a = Math.atan2(p[1] - D.c0[1], p[0] - D.c0[0]) - Math.PI / 2; F.o.rot = Math.round(a * 180 / Math.PI); }
        else { const k = Math.hypot(p[0] - D.c0[0], p[1] - D.c0[1]) / (D.d0 || 1), i0 = SCALES.indexOf(D.s0); let s2 = D.s0; if (k > 1.18 && i0 >= 0 && i0 < SCALES.length - 1) s2 = SCALES[i0 + 1]; else if (k < 0.85 && i0 > 0) s2 = SCALES[i0 - 1]; F.o.scale = s2; }
        this.syncFrame3d();
      };
      const up = (e: PointerEvent) => { if (!this.frameDrag) return; this.frameDrag = null; this.scene.setOrbit(true); try { host.releasePointerCapture(e.pointerId); } catch { /* */ } this.renderFramePanel(); };
      host.addEventListener('pointerdown', down, true); host.addEventListener('pointermove', move, true); host.addEventListener('pointerup', up, true);
      this.frameOff = () => { host.removeEventListener('pointerdown', down, true); host.removeEventListener('pointermove', move, true); host.removeEventListener('pointerup', up, true); };
    }
    this.syncFrame3d(); this.renderPanel();
    const g = this.frameGeom(); if (g) this.scene.frameRings([[[g.c[0] - g.w, g.c[1] - g.h], [g.c[0] + g.w, g.c[1] + g.h]]]);
  }
  private frameGeom(): { c: XY; w: number; h: number; col: number; rot: number } | null {
    const F = this.sframe; if (!F) return null;
    const L = sheetLayout(F.o), m = F.o.scale / 1000;
    return { c: F.o.center!, w: L.vw * m, h: L.vh * m, col: L.col ? (L.col + L.gap) * m : 0, rot: (F.o.rot ?? 0) * Math.PI / 180 };
  }
  private syncFrame3d(): void { const g = this.frameGeom(); this.scene.setSheetFrame(g ? { ...g, dim: this.sframe!.dim } : null); }
  private endFrame(): void { this.sframe = null; this.frameDrag = null; this.frameOff?.(); this.frameOff = null; this.scene.setOrbit(true); this.scene.setSheetFrame(null); this.renderPanel(); }
  /** ramkani toʻplamga yozish: mavjud varaqni yangilash yoki yangisini qoʻshish → indeks */
  private commitFrame(): number {
    const F = this.sframe!, doc = this.store.doc, sheets = [...(doc.sheets?.length ? doc.sheets : [])];
    const rec = { id: F.idx != null && sheets[F.idx] ? sheets[F.idx].id : uid('sh_'), opts: JSON.parse(JSON.stringify({ ...F.o, rot: F.north ? 0 : F.o.rot })) };
    let i: number; if (F.idx != null && sheets[F.idx]) { sheets[F.idx] = rec; i = F.idx; } else { sheets.push(rec); i = sheets.length - 1; }
    this.run(() => this.store.dispatch({ type: 'setSheets', sheets }));
    return i;
  }
  private renderFramePanel(): void {
    const F = this.sframe!, o = F.o, p = this.el.panel, doc = this.store.doc;
    p.dataset.mode = 'frame';
    const n = (doc.sheets?.length ?? 0) + (F.idx == null ? 1 : 0), num = `MR-${String((F.idx ?? (doc.sheets?.length ?? 0)) + 1).padStart(2, '0')}`;
    const set = (patch: Partial<SheetOpts>) => { Object.assign(F.o, patch); this.syncFrame3d(); this.renderFramePanel(); };
    const L = sheetLayout(o), m = o.scale / 1000, r = sheetSvg(doc, this.sheetCtx(), { ...o, rot: F.north ? 0 : o.rot }, new Date(), false, tr);
    const tile = (attrs: Record<string, unknown>, t: string) => h('button', { class: 'tile', ...attrs }, h('span', {}, t));
    p.replaceChildren(
      h('header', {}, h('div', { class: 'sp-step' }, h('span', {}, `${tr('Varaq ramkasi')} · ${num}`), h('span', { class: 'sp-prog' }, h('i', { style: 'width:100%' }))), h('h2', {}, tr('Varaq ramkasi')),
        h('p', {}, tr('Varaq chegarasini toʻgʻridan-toʻgʻri xaritada joylang: ramka = format × masshtab.'))),
      h('div', { class: 'body' },
        h('div', { class: 'tiles c3', id: 'frKind' }, ...SHEET_KINDS.map(k => tile({ 'data-kind': k.id, 'aria-pressed': o.kind === k.id, onclick: () => set({ kind: k.id }) }, tr(k.name)))),
        h('div', { class: 'field' }, h('label', {}, tr('Format')), h('div', { class: 'seg sm', id: 'frPaper' }, ...(['A4', 'A3', 'A2', 'A1', 'A0'] as const).map(x => h('button', { 'aria-pressed': o.paper === x, onclick: () => set({ paper: x }) }, x)))),
        h('div', { class: 'field' }, h('label', {}, tr('Yoʻnalish')), h('div', { class: 'seg sm' }, h('button', { 'aria-pressed': o.landscape, onclick: () => set({ landscape: true }) }, tr('Yotiq')), h('button', { 'aria-pressed': !o.landscape, onclick: () => set({ landscape: false }) }, tr('Tik')))),
        h('div', { class: 'field' }, h('label', {}, tr('Masshtab')), h('div', { class: 'tiles c3', id: 'frScale' }, ...SCALES.map(v => tile({ 'data-scale': v, 'aria-pressed': o.scale === v, onclick: () => set({ scale: v }) }, `1:${v.toLocaleString('ru-RU')}`)))),
        h('div', { class: 'row', style: 'gap:6px;align-items:flex-start' }, h('span', { class: 't-small', style: 'flex:1' }, tr('Ramkani suring va aylantiring. Burchakni tortsangiz — masshtab keyingi standartga oʻtadi.')), h('span', { class: 'chip warn' }, tr('andoza'))),
        h('div', { class: 'group' },
          h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Ramkadan tashqarini xiralashtirish')), sw({ id: 'frDim', label: tr('Ramkadan tashqarini xiralashtirish'), on: F.dim, onchange: v => { F.dim = v; this.syncFrame3d(); } })),
          h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Shimol — varaq tepasida')), sw({ id: 'frNorth', label: tr('Shimol — varaq tepasida'), on: F.north, onchange: v => { F.north = v; if (v) F.o.rot = 0; this.syncFrame3d(); this.renderFramePanel(); } }))),
        h('div', { class: 'glabel' }, h('span', {}, tr('Oldindan koʻrish'))),
        h('div', { class: 'planbox', id: 'frPrev', html: r.svg.replace(/^<\?xml[^>]*>\s*/, '').replace(/width="[^"]*mm" height="[^"]*mm"/, 'width="100%"') }),
        h('span', { class: 't-small', id: 'frInfo' }, `${o.paper} · 1:${o.scale.toLocaleString('ru-RU')} · ${fmt(L.vw * m, 0)} × ${fmt(L.vh * m, 0)} m · ${r.labels.full} / ${r.labels.total} ${tr('yozuv')} · ${tr('matn')} ${r.minText >= 2.5 ? '≥' : '<'} 2,5 mm`)),
      h('footer', {},
        h('button', { class: 'btn', id: 'frCancel', onclick: () => this.endFrame() }, tr('Bekor')),
        h('button', { class: 'btn', id: 'frMore', title: tr('Bu ramkani toʻplamga qoʻshib, yangi ramka'), onclick: () => { this.commitFrame(); const g = this.frameGeom()!; this.sframe = { ...F, idx: null, o: { ...F.o, center: [g.c[0] + g.w * 0.6, g.c[1]], stamp: {} } }; this.syncFrame3d(); this.renderFramePanel(); } }, tr('Yana varaq')),
        h('button', { class: 'btn btn-primary', id: 'frOpen', onclick: () => { const i = this.commitFrame(); this.endFrame(); this.openGraphics(i); } }, tr('Varaqni ochish'))));
    void n;
  }

  /** Grafika varaqlari uchun atrof — mahalliy metrda */
  /**
   * 02.11 (egasi: tahlil varaqlari — «piyoda masofasi va xizmat radiuslari»): 9-qadam tahlili varaq uchun — har xizmat turi:
   * piyoda tarmogʻi kesmalari (masofa), obyektlar, turar joy binolari (radius ichida / tashqarida). Hisob 9-qadamdagi bilan bir xil.
   */
  /** Tarmoq qirralarini ≤ 12 m boʻlaklarga boʻlib, har boʻlak oʻrtasigacha masofa (rang chegarasi qirra ichida ham aniq tushadi) */
  private svcSheet(): SheetSvc[] {
    const pieces = (net: Net, D: Float64Array | number[], R: number) => net.segs.flatMap(([ia, ib]) => {
      const a = net.xy[ia], b = net.xy[ib], Da = D[ia], Db = D[ib], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!Number.isFinite(Da) && !Number.isFinite(Db)) return [];
      const lo = Math.min(Da, Db); if (lo > 1.5 * R || L <= 12) return [{ a, b, d: Math.min(Da + L / 2, Db + L / 2) }];
      const n = Math.ceil(L / 12), at = (t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      return Array.from({ length: n }, (_, k) => { const m = (k + 0.5) / n; return { a: at(k / n), b: at((k + 1) / n), d: Math.min(Da + m * L, Db + (1 - m) * L) }; });
    });
    const doc = this.store.doc;
    if (!this.svc.res || this.svc.buildings !== doc.buildings) { try { this.runServices(true); } catch { return []; } }
    const S = this.svc; if (!S.res || !S.net) return [];
    return S.res.map(r => ({ id: r.kind, name: svcDef(r.kind).name, r: r.r, rTxt: rTxt(r), share: r.share,
      segs: pieces(S.net!, r.D, r.r),
      src: S.src[r.kind] ?? [], obj: S.obj?.[r.kind], dem: S.demand.map((d, i) => ({ p: d.p, bid: d.bid, ok: r.dist[i] <= r.rd[i] })) }));
  }
  /** Tahlil varagʻi uchun atrof: atrof yuklanmagan boʻlsa ham tahlil chiziladi */
  private sheetCtxFor(kind: string): SheetCtx | null {
    const GM = kind === 'issiq' || kind === 'hand' || kind === 'twi';
    const GV = kind === 'vertikal' || kind === 'kartogramma';
    const c = this.sheetCtx();
    // 11.12: bosh reja va kadastr varaqlari atrof yuklanmagan boʻlsa ham chiziladi (avval «yuklanmagan» chiqardi)
    if ((kind === 'genplan' || kind === 'kadastr' || kind === 'qizil') && !c) return { buildings: [], roads: [], rails: [], water: [], waterways: [], green: [], trees: [], genplan: this.genplanSheet(), kadastr: this.kadastrSheet() };
    if (kind !== 'xizmat' && kind !== 'ijtimoiy' && kind !== 'insol' && kind !== 'shamol' && !GM && !GV) return c;
    const base = c ?? { buildings: [], roads: [], rails: [], water: [], waterways: [], green: [], trees: [] };
    if (GV) return { ...base, grade: this.gradeSheet() };
    if (GM) return { ...base, gmap: this.gmapSheet(kind as 'issiq' | 'hand' | 'twi') };
    if (kind === 'insol') return { ...base, insol: this.insolSheet() };
    if (kind === 'shamol') return { ...base, wind: this.windSheet() };
    return { ...base, svc: this.svcSheet() };
  }
  /** 04.11 (egasi: tahlil varaqlari — shamol): stansiya guli va 6-qadamda hisoblangan oqim (koʻrsatilgan rejimda) */
  private windSheet(): SheetCtx['wind'] {
    const now = this.windNow(); if (!now) return null;
    const { st, km, src } = now, pv = prevailing(st), w = this.wind, hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
    const RAT: [number, number, string][] = [[0.4, 0x2b3a67, '< 0,4 pana'], [0.7, 0x4a6fa5, '0,4–0,7'], [0.9, 0x7fb3c8, '0,7–0,9'], [1.1, 0xe8e4c9, '0,9–1,1 ochiq joydek'], [1.3, 0xf6c86b, '1,1–1,3'], [1.5, 0xf29a4a, '1,3–1,5'], [Infinity, 0xd9534f, '> 1,5 tezlashish']];
    const base = { station: `${src !== 'epw' ? st.name : st.name.replace(/\./g, ' ')} · ${Math.round(km)} km`, src: src === 'epw' ? 'TMYx (EPW)' : srcShort(src), rose: st.rose, dir: w.stats?.dir ?? this.windDir ?? pv.deg, prevailing: rumbName(pv.k), mean: st.mean, calm: st.calm };
    if (!w.stats || !w.pts || !w.ratio || !w.cell) return base;
    const cols = w.mode === 'ratio' ? w.ratio.map(r => hex(RAT.find(x => r < x[0])![1])) : w.ratio.map(r => hex(LAWSON[lawsonClass(r * w.stats!.p95)][1]));
    const legend: [string, string][] = w.mode === 'ratio' ? RAT.map(([, c, t]) => [hex(c), t]) : LAWSON.map(([, c, t]) => [hex(c), t]);
    return { ...base, pts: w.pts, cols, cell: w.cell, legend, mode: w.mode };
  }
  private insolSheet(): SheetCtx['insol'] {
    const I = this.insolGrid; if (!I) return null;
    const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
    return { pts: I.pts, hours: I.hours, cell: I.cell, date: I.date, stale: I.buildings !== this.store.doc.buildings, bins: INSOL_BINS.map(([t, c, l]) => [t, hex(c), l] as [number, string, string]) };
  }
  /** 02.12: shahar bosh rejasi qatlami varaqlar uchun (mahalliy metrda).
   *  09.12 (egasi: «varaqlarda bosh reja sahnada ochiq boʻlishiga qaramasdan koʻrsatishi kerak»; #969 qarori): sahnadagi kalitlar — qatlamni
   *  yashirish va toifalarni oʻchirish — faqat sahna uchun; varaqda barcha zonalar chiqadi (avval qatlam yashirilsa varaq «yuklanmagan» derdi) */
  private genplanSheet(): SheetCtx['genplan'] {
    const doc = this.store.doc, m = (doc.userLayers ?? []).find(isGenplanLayer), fs = m ? this.ul.data.get(m.id) : undefined;
    if (!m || !fs?.length) return null;
    const fr = frame(doc.origin), col = (c: number) => '#' + c.toString(16).padStart(6, '0'), cat = new Map(m.cats.map(c => [c.v, c]));
    const zones = fs.flatMap(f => { const v = String(f.p.zona ?? ''), c = cat.get(v); if (!c || !f.polys?.length) return [];
      return [{ polys: f.polys.map(pl => pl.map(r => r.map(fr.toLocal))), color: col(c.color), cat: c.label, street: v === GP_STREET_LABEL, p: f.p as Record<string, string | number | null> }]; });
    return zones.length ? { zones, src: GENPLAN_SITE, date: new Date(m.added).toLocaleDateString('ru-RU') } : null;
  }
  /** 09.12: yer uchastkalari (kadastr) qatlami «Kadastr xaritasi» varagʻi uchun — mahalliy metrda, turi rangida; sahnadagi kalitlarga qaramaydi */
  private kadastrSheet(): SheetCtx['kadastr'] {
    const doc = this.store.doc, m = (doc.userLayers ?? []).find(isKadastrLayer), fs = m ? this.ul.data.get(m.id) : undefined;
    if (!m || !fs?.length) return null;
    const fr = frame(doc.origin), col = (c: number) => '#' + c.toString(16).padStart(6, '0');
    const parcels = fs.flatMap(f => { if (!f.polys?.length) return []; const t = String(f.p.turi ?? KD_NOTURAR);
      return [{ polys: f.polys.map(pl => pl.map(r => r.map(fr.toLocal))), turi: t, color: col(KD_TURI_COLORS[t] ?? KD_TURI_COLORS[KD_NOTURAR]), m2: Number(f.p.maydon_m2) || 0 }]; });
    return parcels.length ? { parcels, src: KADASTR_SITE, date: new Date(m.added).toLocaleDateString('ru-RU') } : null;
  }
  /** 14.12: toʻliq DXF uchun — atrof yuklanmagan boʻlsa ham kadastr va bosh reja (sheetCtxFor('kadastr') kabi) */
  private sheetCtxFull(): SheetCtx | null { return this.sheetCtx() ?? this.sheetCtxFor('kadastr'); }
  private shOsm: { b: ContextBundle; og: LngLat; v: Pick<SheetCtx, 'buildings' | 'roads' | 'rails' | 'water' | 'waterways' | 'green' | 'trees'> } | null = null;
  private sheetCtx(): SheetCtx | null {
    const b = this.ctxMgr.current; if (!b) return null;
    const og = this.store.doc.origin, fr = frame(og), L = (r: LngLat[]) => r.map(fr.toLocal), o = b.osm;
    // 22.12: atrof (5 000+ bino) mahalliy koordinatalarga bir marta oʻgiriladi — har varaqda qaytadan emas (sheet.ts keshi ham shu massivlarga tayanadi)
    if (!this.shOsm || this.shOsm.b !== b || this.shOsm.og !== og) this.shOsm = { b, og, v: {
      buildings: o.buildings.map(x => ({ id: x.id, rings: x.rings.map(L), h: x.h })),
      roads: o.roads.map(x => ({ id: x.id, pts: L(x.pts), w: x.w, cls: x.cls, ...(x.name ? { name: x.name } : {}) })),
      rails: o.rails.map(x => L(x.pts)),
      water: o.water.map(x => x.rings.map(L)),
      waterways: o.waterways.map(x => ({ pts: L(x.pts), w: x.w })),
      green: o.green.map(x => ({ rings: x.rings.map(L), kind: x.kind })),
      trees: o.trees.map(fr.toLocal),
    } };
    return {
      ...this.shOsm.v,
      // 04.11: «Relyef» varagʻi — balandlik toʻri (mahalliy markaz bilan)
      genplan: this.genplanSheet(),
      kadastr: this.kadastrSheet(),
      terrain: b.terrain ? { n: b.terrain.n, step: b.terrain.step, radius: b.terrain.radius, c0: fr.toLocal(b.terrain.center), h: b.terrain.h } : null,
      stops: [...(this.svc.poi?.pois ?? []).filter(p => p.kind === 'bekat' || p.kind === 'metro').map(p => ({ p: fr.toLocal(p.at), kind: p.kind as 'bekat' | 'metro' })), ...this.store.doc.pois.filter(p => p.kind === 'bekat' || p.kind === 'metro').map(p => ({ p: fr.toLocal(p.at), kind: p.kind as 'bekat' | 'metro' }))],
    };
  }
  /** c74: Chizmadon albomi rejalarining grafika shabloni (albom ochilganda va «Uslub» boʻlimida beriladi) */
  private chGs: string | undefined;
  /** 22.12: Chizmadon «Loyiha hududi»da tanlangan joy (sukut — loyihaning oʻzi) */
  private chJoy: LngLat | null = null;
  /** 18.11: atrof yuklanganda Chizmadon rejalarini yangilash (Chizmadon oʻzi roʻyxatdan oʻtkazadi) */
  private chCtxCb: (() => void) | null = null;
  private chCtxB: ContextBundle | null = null;
  /** funksiya rangi sahna shabloni boʻyicha (ro'yxat va legendalar sahna bilan bir xil) */
  private zcol(u: string): number { const g = gstyleById(this.store.doc.gstyle); return g.id === 'joriy' ? ZONE_COL[u] ?? 0xcccccc : useColorOf(g, u); }
  /** Chizmadon (CH-Yagona): albom loyiha bilan saqlanadi; Varaqlardan kelgan xarita — «Loyihadan» */
  openCh(incoming?: Omit<ChInbox, 'id' | 'at'>, noWait = false): void {
    if (needsLogin()) { void ensureLogin(undefined, 'Chizmadonda ishlash uchun kiring. Hisob bepul.').then(ok => { if (ok) this.openCh(incoming, noWait); }); return; }
    // 20.11: TIK va meʼyoriy tekshiruv Chizmadon ochilganda bir marta olinadi — hisob tayyor boʻlmasa (#/chizmadon havolasi, yuklanish
    // paytida) albomda TIK jadvali umuman chiqmasdi. Endi hisob tugashi kutiladi (katta loyihada 1–2 daqiqa; eng koʻpi 3 daqiqa).
    if (!this.last && !noWait) {
      if (incomingWait.has(this)) return;
      incomingWait.add(this); toast(tr('Loyiha hisoblanmoqda — Chizmadon tayyor boʻlgach ochiladi'));
      const t0 = Date.now(), tick = () => { if (this.last || Date.now() - t0 > 180000) { incomingWait.delete(this); otishRun('chz', () => this.openCh(incoming, true)); } else setTimeout(tick, 500); };
      setTimeout(tick, 500); return;
    }
    const doc = this.store.doc;
    if (incoming) zanjirYoz(doc.id, { tur: 'varaq', dan: 'mr', ga: 'chz', nom: incoming.name, obj: incoming.name, payload: { updated: doc.updated, name: incoming.name } });
    // 22.12: koʻcha kesimlarini Koʻchasoz chizadi (yashirin, ≈0,2 s); tayyor boʻlgach shu sahifalar bir marta qayta chiziladi, eksport ularni kutadi
    let ksT: ReturnType<typeof setTimeout> | undefined;
    const ksPages = () => { clearTimeout(ksT); ksT = undefined; this.chAxoCb?.(['p:page:a:kocha', ...(this.store.doc.cuts ?? []).map(c => `p:cut:${c.id}`)]); };
    const offKs = onKsReady(() => { clearTimeout(ksT); ksT = setTimeout(ksPages, 60); });
    openChizmadon({
      own: doc.svc === 'chz', projects: () => void openChzProjects(doc.id),
      nav: ({ close, flush }) => {
        const own = doc.svc === 'chz', p = own ? null : doc.id;   // Chizmadonning oʻz loyihasi — boshqa xizmatlar loyihasiz ochiladi
        return xizmatlarNav('chz', { p, go: (id, from) => { if (id === 'mr' && !own) { close(); return; } flush(); void this.saver.flush().finally(() => otishTo(id, svcLinks(p)[id], from)); } });
      },
      jamoa: { id: doc.id, ulash: () => this.openShare() },
      project: doc.name, place: this.normSet() === 'UA' ? '' : demoRow(this.distLive())?.name.replace(/\s+/g, ' ').trim() ?? '', origin: [doc.origin[0], doc.origin[1]], data: doc.chizmadon, incoming,
      save: d => this.run(() => this.store.dispatch({ type: 'setChizmadon', data: d as unknown as Record<string, unknown> }, 'chizmadon')),
      norms: () => normLine(this.store.doc, tr),
      normt: () => this.allRules().filter(r => r.status !== 'na').map(r => [tr(r.title), `${r.source.doc}, ${r.source.clause}`, r.limit != null && r.limit !== '' ? String(r.limit) : '—', r.value != null ? `${fmt(r.value, Math.abs(r.value) < 10 ? 2 : 0)}${r.unit ? ' ' + r.unit : ''}` : '—', r.status]),
      // 20.11: albom TIK i toʻliq (avval 14 qator); meʼyoriy tekshiruv — alohida jadval
      tik: () => this.tep().filter(r => r.v != null && r.v !== '').slice(0, 60).map(r => [r.name, r.unit, typeof r.v === 'number' ? (r.v === 0 ? '—' : fmt(r.v, Math.abs(r.v) < 10 ? 2 : 0)) : String(r.v)]),   // 04.12 (sinov 10): hisoblanmagan — «—», «0,00» emas
      siteMap: () => {
        const d2 = this.store.doc; if (!d2.site && !d2.buildings.length) return undefined;
        const o: SheetOpts = { ...SHEET_DEFAULT, kind: 'zona', gstyle: this.chGs, show: { ...SHEET_DEFAULT.show, title: false, legend: false, plotTable: false, stamp: false, situation: false, frame: false, scaleBar: false, north: false } };
        const r = sheetSvg(d2, this.sheetCtx(), o, new Date(), false, tr);
        return mapOnly(r.svg, r.scale) ?? undefined;
      },
      plans: () => this.chPlans(),
      // c74: albom rejalarining grafika shabloni (Chizmadon «Uslub» boʻlimi)
      gstyle: id => { this.chGs = id; },
      joy: (lat, lon) => { this.chJoy = [lon, lat]; },
      // 04.11: Chizmadon «Sahna rasmi» — joriy kamera va uslub, lekin ish belgilarisiz (izolyatsiya, tanlov, tutqichlar, kesim)
      scene: () => { try { return this.scene.drawingShot(() => this.scene.snapshot()); } catch { return null; } },
      // yopilganda manzil loyihaning oʻziga qaytadi (aks holda qayta yuklashda Chizmadon yana ochiladi)
      ctxReady: cb => { this.chCtxCb = cb; },
      lazyReady: cb => { this.chAxoCb = cb; },
      flush: async () => { const a = await this.akso.flush(), k = await ksIdle(); if (k) ksPages(); return a || k; },
      onClose: () => { offKs(); clearTimeout(ksT); this.chCtxCb = null; this.chAxoCb = null; this.akso.close(); this.telefon?.jamoa(); if (/\/chizmadon$/.test(location.hash)) history.replaceState(null, '', `#/p/${this.store.doc.id}`); },
    });
  }

  /**
   * 19-band: Chizmadonga Master rejaning barcha rejalari — Varaqlar namunalari (xarita qismi, shartli belgilari bilan)
   * va har bino uchun kvartirografiya (turar qavat rejasi, kvartiralar rangda). Hisob dangasa — material koʻringanda.
   */
  private chPlans(): PlanSrc[] {
    const d2 = this.store.doc; if (!d2.site && !d2.buildings.length) return [];
    let ctx: SheetCtx | null | undefined;
    const off = { title: false, legend: false, plotTable: false, stamp: false, situation: false, frame: false, scaleBar: false, north: false };
    // 22.12 (egasi: «komponovkani yirikroq»): choʻzilgan uchastka «Loyiha albomi»da varaq boʻylab buriladi — hamma rejada bitta burchak (albom/burchak.ts)
    let B0: number | null = null;
    const bur = (f?: { bur?: boolean }): number => (!f?.bur ? 0 : B0 ??= rejaBurchagi(d2.site?.rings[0]?.map(frame(d2.origin).toLocal)));
    const mk = (id: string, name: string, on: boolean, o: Partial<SheetOpts>): PlanSrc => ({ id, name, on, burilur: o.kind !== 'vaziyat', get: f => {
      if (!ctx) ctx = this.sheetCtx();   // 18.11: atrof hali yoʻq boʻlsa — keyingi chaqiruvda qayta (null keshlanmaydi)
      const rot = bur(f), r = sheetSvg(this.store.doc, ctx, { ...SHEET_DEFAULT, ...o, rot, gstyle: this.chGs, show: { ...SHEET_DEFAULT.show, ...off } }, new Date(), false, tr);
      const m = mapOnly(r.svg, r.scale, r.focus); return m ? { ...m, north: rot, legend: r.legend } : null;
    } });
    const out: PlanSrc[] = [
      mk('p:plan:bosh', 'Bosh reja', true, { kind: 'bosh' }),
      // eski albomlarda «p:plan» — zonalashtirish (avval «Bosh reja» nomi bilan)
      mk('p:plan', 'Zonalashtirish (land use)', true, { kind: 'zona' }),
      mk('p:plan:fn', 'Funksional reja', true, { kind: 'bosh', layers: { bld: { fill: 'use' } } }),
      mk('p:plan:qavat', 'Qavatlar soni', true, { kind: 'qavat' }),
      mk('p:plan:figura', 'Figura-fon', true, { kind: 'figura' }),
      mk('p:plan:landshaft', 'Landshaft', true, { kind: 'landshaft' }),
      mk('p:plan:vaziyat', 'Vaziyat sxemasi', true, { kind: 'vaziyat' }),
      // 02.11: tahlil — cheklovlar rejasi va yer balansi (juft jadval)
      { ...mk('p:plan:cheklov', 'Cheklovlar rejasi', true, { kind: 'cheklov' }), table: { id: 'p:balans', name: 'Yer balansi', title: tr('Yer balansi'), rows: () => balanceTable(this.store.doc, tr), free: true } },
      { ...mk('p:plan:yashil', 'Yashil balans', true, { kind: 'yashil' }), table: { id: 'p:yashilbal', name: 'Yashil balans jadvali', title: tr('Yashil balans'), rows: () => balanceTable(this.store.doc, tr, 'yashil'), free: true } },
      { ...mk('p:plan:transport', 'Transport sxemasi', true, { kind: 'transport' }), table: { id: 'p:transportbal', name: 'Koʻchalar va avtoturargohlar', title: tr('Koʻchalar va avtoturargohlar'), rows: () => transportTable(this.store.doc, tr), free: true } },
      { id: 'p:plan:insol', name: 'Insolyatsiya', on: true, burilur: true, get: f => {
        const rot = bur(f), r = sheetSvg(this.store.doc, this.sheetCtxFor('insol'), { ...SHEET_DEFAULT, kind: 'insol', rot, gstyle: this.chGs, show: { ...SHEET_DEFAULT.show, ...off } }, new Date(), false, tr);
        const m = mapOnly(r.svg, r.scale, r.focus); return m ? { ...m, north: rot, legend: r.legend } : null;
      } },
      // 04.11: tahlil — qurilish navbati (jadval bilan)
      { ...mk('p:plan:navbat', 'Qurilish navbati', this.store.doc.buildings.some(b => (b.stage ?? 1) > 1), { kind: 'navbat' }), table: { id: 'p:navbatlar', name: 'Qurilish navbatlari', title: tr('Qurilish navbatlari'), rows: () => { const r = stageRows(this.store.doc, tr); return r.length ? [[tr('Qurilish navbatlari'), tr('m² / soni')], ...r.map(x => [x.t, x.vt ?? ''])] : null; }, free: true } },
      // 04.11: tahlil — relyef (gipsometriya va gorizontallar)
      { id: 'p:plan:relyef', name: 'Relyef', on: true, burilur: true, get: f => {
        const c = this.sheetCtx(); if (!c?.terrain) return null;
        const rot = bur(f), r = sheetSvg(this.store.doc, c, { ...SHEET_DEFAULT, kind: 'relyef', rot, gstyle: this.chGs, show: { ...SHEET_DEFAULT.show, ...off } }, new Date(), false, tr);
        const m = mapOnly(r.svg, r.scale, r.focus); return m ? { ...m, north: rot, legend: r.legend } : null;
      } },
      // 02.12: aholi yosh tarkibi (diagramma) va ijtimoiy ehtiyoj jadvali (talab ↔ loyihadagi sigʻim) — core/aholi.ts
      { id: 'p:chart:aholi', name: 'Aholi yosh tarkibi', on: true, role: 'chart', get: () => {
        const D = this.last?.d, r = this.normSet() === 'UA' ? null : demoRow(this.distLive()); if (!D || D.population <= 0 || !r) return null;
        const c = ageChartSvg(D.population, r, r.name.replace(/\s+/g, ' ').trim(), DEMO.year, tr); // 22.12 (albom tahlili): ageChartSvg tashqi <svg width="…mm"> bilan keladi — katak ichida mm birligi ~3,8 marta kattalashtirib kesardi; faqat ichi olinadi
        return { svg: `<g font-family="Archivo, Arial, sans-serif">${c.svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>`, vb: [0, 0, c.w, c.h], w: c.w, h: c.h, contain: true, frame: false };   // shrift tashqi <svg> da edi — u bilan ketib qolmasin
      }, table: { id: 'p:ehtiyoj', name: 'Ijtimoiy ehtiyoj', title: tr('Ijtimoiy ehtiyoj'), rows: () => { const D = this.last?.d; return D && D.population > 0 ? needTable(needs(D, demoRow(this.distLive()), this.normSet() === 'UA'), tr) : null; } } },
      // 04.12: yiriklashtirilgan smeta — xarajat tuzilmasi (diagramma) va smeta jadvali; hisob «Narx» boʻlimi va varaq bilan bitta
      // 08.12 (egasi: TIA rejimi): TIA rejimida albomda bitta «Moliyaviy-iqtisodiy model» sahifasi; batafsil smeta, moliya va sezgirlik — «Batafsil» rejimida
      ...(this.tiaMode() ? [] : [{ id: 'p:chart:smeta', name: 'Xarajat tuzilmasi', on: true, album: true, role: 'chart', get: () => { const e = this.costSheetIn(); if (!e || 'err' in e) return null; const c = costChartSvg(e, tr); return { svg: c.svg, vb: [0, 0, c.w, c.h], w: c.w, h: c.h }; },
        table: { id: 'p:smeta', name: 'Yiriklashtirilgan smeta', title: tr('Yiriklashtirilgan smeta'), rows: () => { const e = this.costSheetIn(); return e && !('err' in e) ? costTable(e, tr) : null; }, free: true } } as PlanSrc]),
      // 04.12 (sinov 47-band; siyosat: ekonomika albomda boʻlishi shart): moliyaviy natija, sezgirlik va SWOT — varaqlar bilan bir xil, tayyor sahifa sifatida
      ...([...(this.tiaMode() ? [['p:page:tia', 'Moliyaviy-iqtisodiy model', () => { const f = this.tiaIn(); return f && !('err' in f) ? tiaSheet(f, tr) : null; }]] as const : [
        ['p:page:moliya', 'Moliyaviy natija', () => { const f = this.feasIn(); return f && !('err' in f) ? feasSheet(f, tr) : null; }],
        ['p:page:sezgirlik', 'Sezgirlik tahlili', () => { const f = this.sensIn(); return f && !('err' in f) ? sensSheet(f, tr) : null; }]] as const),
        ['p:page:swot', 'SWOT tahlili', () => { const f = this.swotIn(); return f && !('err' in f) ? swotSheet(f, tr) : null; }]] as const).map(([id, name, mk]): PlanSrc => ({ id, name, on: true, album: true, role: 'page',
        get: () => { const S = mk(); if (!S) return null; const W = 390, H = 250; return { svg: `<g font-family="Archivo, Arial, sans-serif">${S.body(0, 0, W, H)}</g>`, vb: [0, 0, W, H], w: W, h: H, contain: true }; } })),
      // 17.12 (albom, prototip): TIA albomining yangi uslubdagi sahifalari — hisob shu yerdan, chizma chizmadon/albom da
      ...albomPlans(() => this.albomIn(), tr, { cheklov: () => out.find(p => p.id === 'p:plan:cheklov')?.get() ?? null, lab: () => ({ doc: this.store.doc, tep: this.tep(), rules: this.allRules(true), svc: () => this.svcSheet(), net: () => this.svc.net, gp: () => this.genplanSheet() }),
        // «Hudud va iqlim»: joyi va uchastka chegarasi; «Joylashuv»: Toshkent asos xaritasi (public/chizmadon/toshkent-joy.json) — kelgach faqat shu sahifa qayta chiziladi (22.12: hammasi emas — atrof yuklangan loyihada 13 s qotish edi)
        joy: () => { const q = this.store.doc, j = this.chJoy; return j && Math.abs(j[0] - q.origin[0]) + Math.abs(j[1] - q.origin[1]) > 1e-3 ? { origin: j } : q; },
        site: () => this.store.doc, onData: ids => this.chAxoCb?.(ids),
        // «Kvartira tarkibi»: rejalar keshdan; insolyatsiya — faqat shu rejalar uchun hisoblangan boʻlsa (Xonadonlar → «Derazalar insolyatsiyasi»)
        kv: () => { const ps = planApartments(this.store.doc), A = this.apt; return { plans: ps, insol: A.stats && A.run && A.plans === ps ? { pts: A.pts, run: A.run, date: A.date ?? '03-22' } : null }; },
        // «Quyosh va soya»: Quyosh qadamidagi «Insolyatsiya xaritasi (uchastka)» natijasi (keshdan tiklangani ham); binolar oʻzgargan boʻlsa — eskirgan belgisi
        sun: () => { const I = this.insolGrid; return I ? { pts: I.pts as [number, number][], hours: I.hours, cell: I.cell, date: I.date, stale: I.buildings !== this.store.doc.buildings } : null; } }),
      // 01.12: vertikal rejalashtirish (10-qadam) — relyefni tashkil etish rejasi va yer massalari kartogrammasi (hajmlar jadvali bilan)
      ...(['vertikal', 'kartogramma'] as const).map((kd): PlanSrc => ({ id: `p:plan:${kd}`, name: kd === 'vertikal' ? 'Relyefni tashkil etish rejasi' : 'Yer massalari kartogrammasi', on: true, get: () => {
        const c = this.sheetCtxFor(kd); if (!c?.grade || 'err' in c.grade) return null;
        const r = sheetSvg(this.store.doc, c, { ...SHEET_DEFAULT, kind: kd, gstyle: this.chGs, show: { ...SHEET_DEFAULT.show, ...off } }, new Date(), false, tr);
        const m = mapOnly(r.svg, r.scale, r.focus); return m ? { ...m, legend: r.legend } : null;
      }, ...(kd === 'kartogramma' ? { table: { id: 'p:yermassa', name: 'Yer massalari hajmi', title: tr('Yer massalari hajmi, m³'), rows: () => { const gs = this.gradeSheet(); return gs && 'grid' in gs ? [[tr('Yer massalari hajmi, m³'), tr('toʻkish'), tr('qazish')], ...vedomost(gs, tr).rows] : null; }, free: true } } : {}) })),
      // 04.11: tahlil — shamol (guli va oqim)
      { id: 'p:plan:shamol', name: 'Shamol', on: true, burilur: true, get: f => {
        const rot = bur(f), r = sheetSvg(this.store.doc, this.sheetCtxFor('shamol'), { ...SHEET_DEFAULT, kind: 'shamol', rot, gstyle: this.chGs, show: { ...SHEET_DEFAULT.show, ...off } }, new Date(), false, tr);
        const m = mapOnly(r.svg, r.scale, r.focus); return m ? { ...m, north: rot, legend: r.legend, ...(r.noSrc ? { empty: true, kut: true } : {}) } : null;
      } },
      // 06.11 (egasi): yer sathi xaritalari — yuza qizishi, suv bosish xavfi (HAND), namlik (TWI); maʼlumot boʻlsa yoqilgan
      ...(([['issiq', 'Yuza qizishi'], ['hand', 'Suv bosish xavfi (HAND)'], ['twi', 'Namlik (TWI)']] as const).map(([k, nm]) => { const has = () => { const g = this.gmapSheet(k); return !!g && 'pts' in g && g.pts.length > 0; }; return { id: `p:plan:${k}`, name: nm, on: k === 'issiq' ? !!this.heatCache : !!this.ctxMgr.current?.terrain, burilur: true, get: (f?: { bur?: boolean }) => {
        if (!has()) return null;
        const rot = bur(f), r = sheetSvg(this.store.doc, this.sheetCtxFor(k), { ...SHEET_DEFAULT, kind: k, rot, gstyle: this.chGs, show: { ...SHEET_DEFAULT.show, ...off } }, new Date(), false, tr);
        const m = mapOnly(r.svg, r.scale, r.focus); return m ? { ...m, north: rot, legend: r.legend } : null;
      } } as PlanSrc; })),
      // 02.11: tahlil varaqlari — xizmat radiusi (piyoda tarmogʻi boʻylab, 9-qadam tahlili); asosiylari sukut boʻyicha yoqilgan
      ...SERVICES.map(sv => { let c2: SheetCtx | null | undefined; return { id: `p:plan:svc:${sv.id}`, name: `${tr('Xizmat radiusi')} · ${tr(sv.name)}`, on: SVC_ON.includes(sv.id), burilur: true, get: (f?: { bur?: boolean }) => {
        if (!c2) c2 = this.sheetCtxFor('xizmat');
        const rot = bur(f), r = sheetSvg(this.store.doc, c2, { ...SHEET_DEFAULT, kind: 'xizmat', svc: sv.id, svcAlbom: true, rot, gstyle: this.chGs, show: { ...SHEET_DEFAULT.show, ...off } }, new Date(), false, tr);
        // 22.12 (albom tahlili): obyekti topilmagan xizmat — boʻsh reja varagʻi «Loyiha albomi»ga kirmaydi (empty); eski maketlarda «obyekt topilmadi» izohi bilan qoladi
        // kut — atrofdagi obyektlar (OSM) hali yuklanmagan: albom darajasi varaqni tanlaydi, u obyektlar kelgach chiqadi
        const m = mapOnly(r.svg, r.scale, r.focus); return m ? { ...m, north: rot, legend: r.legend, ...(r.noSrc ? { empty: true, kut: !this.svc.poi } : {}) } : null;
      } } as PlanSrc; }),
    ];
    const plans = planApartments(d2), picks = aptPicks(plans), picked = new Map(picks.filter(p => p.kind !== 'upper').map(p => [`${p.bi}|${p.kind}`, p]));
    // 02.11 (egasi: «har qavat rejasi shart emas — tipik va birinchi qavat»): har bino turidan 1-qavat va tipik qavat sukut boʻyicha albomda;
    // qolgan binolar (≤ 12) — materiallarda, oʻchiq
    const aptItem = (pl: SecPlan, bi: number, gi: number | undefined, fl: { from: number; to: number } | null, on: boolean, members: number[] = [bi]): PlanSrc => {   // fl — 1-qavat yoki pogʻonali binoning yuqori qavatlari (null — tipik qavat)
      // 29-band (egasi, 25.10): xonadonlar eksplikatsiyasi — alohida jadval, shu reja bilan bitta varaqning oʻng panelida (autolayout `pair`).
      // Chizmadon tahlili (25.10, 1-bosqich): vaziyat sxemasi ham alohida kichik katakda; reja oʻz katagini toʻldiradi —
      // katakka sigʻadigan eng yirik standart masshtabda (GOST 2.302: 1:50, 1:75, 1:100, 1:200…), choʻzilmaydi.
      let memo: { doc: Project; a: ReturnType<typeof aptSheet> | null } | null = null;
      const sheet = () => { const doc = this.store.doc; if (memo?.doc === doc) return memo.a; const ps = planApartments(doc), i = ps.findIndex(x => x.bid === pl.bid);
        const a = i < 0 ? null : aptSheet(doc, ps, i, gi, 'rang', tr, pl2 => { const bb = doc.buildings.find(x => x.id === pl2.bid); return { tr, fh: doc.settings.floorHeight, fh1: bb ? bLevels(doc.settings, bb).fh1 : undefined, ant: bb && hasAntresol(doc.settings, bb) ? area(bb.footprint.map(frame(doc.origin).toLocal)) * ANTRESOL_SHARE : undefined, bal: doc.buildings.find(b => b.id === pl2.bid)?.bal ?? null }; });
        memo = { doc, a }; return a; };
      const sfx = fl ? `:${fl.from}` : '', nm = fl ? ` · ${tr(groupName(fl))}` : '';
      // 19.11: bir xil reja bir nechta binoda — bitta varaq, sarlavhada hamma binolar («1, 3, 5-binolar»)
      const who = members.length > 1 ? `${members.map(i => i + 1).join(', ')}-${tr('binolar')}` : `${bi + 1}-${tr('bino')}`;
      return { id: `p:apt:${pl.bid}${sfx}`, name: `Kvartirografiya · ${who}${nm}`, on, get: (fit) => {
        const a = sheet(); if (!a) return null;
        const f = a.fit(fit?.w ?? 240, fit?.h ?? 200, fit?.scale);
        return { svg: f.svg, vb: f.vb, w: f.w, h: f.h, scale: f.scale, north: a.north, contain: true, sub: f.sub };
      }, nav: { id: `p:aptnav:${pl.bid}${sfx}`, name: `Vaziyat sxemasi · ${who}${nm}`, title: tr('Vaziyat sxemasi'), draw: (r) => {
        const a = sheet(); return a ? a.nav(r.x, r.y, r.w, r.h) : '';
      } }, table: { id: `p:aptx:${pl.bid}${sfx}`, name: `Xonadonlar eksplikatsiyasi · ${who}${nm}`, title: tr('Kvartiralar eksplikatsiyasi'), rows: () => {
        const a = sheet(); if (!a) return null;
        if (!a.rows.length) return [[tr('Bu qavatda xona maʼlumoti yoʻq')]];
        const tot = a.rows.reduce((t, r) => t + r.area, 0), f1 = (v: number) => v.toFixed(1).replace('.', ',');
        return [['№', tr('Turi'), tr('Maydoni, m²')], ...a.rows.map(r => [String(r.n), `{${APT_FILL[Math.min(4, Math.max(1, r.rooms))]}}${r.rooms} ${tr('xonali')}`, f1(r.area)]), [tr('Jami'), `${a.rows.length}`, f1(tot)]];
      } } };
    };
    plans.slice(0, 12).forEach((pl, bi) => {
      const f = picked.get(`${bi}|first`), t = picked.get(`${bi}|typical`);
      // 05.12 (egasi): seksiya qavat rejalari albomga sukut boʻyicha qoʻyilmaydi (23 varaqdan 12 tasi edi) — materiallarda bor, yoqiladi
      if (f) out.push(aptItem(pl, bi, f.gi, { from: 1, to: 1 }, false, f.members));
      out.push(aptItem(pl, bi, t?.gi, null, false, (t ?? f)?.members));   // tipik qavat (1 qavatli boʻlsa — faqat 1-qavat)
      if (pl.up) { const gs = floorGroups(pl); for (const u of picks) if (u.bi === bi && u.kind === 'upper') out.push(aptItem(pl, bi, u.gi, gs[u.gi], false, u.members)); }   // 22.12: pogʻonali bino — yuqori qavatlar
    });
    // 05.12 (egasi): daha boʻyicha kvartirografiya — shu dahadagi barcha seksiyalar tipik qavati, kvartiralar faqat xonalar soni rangida (1–5, studiya);
    // sukut boʻyicha albomda (seksiya qavat rejalari esa oʻchiq)
    { const PB = this.plan(), cent = (r: XY[]): XY => [r.reduce((t, q) => t + q[0], 0) / r.length, r.reduce((t, q) => t + q[1], 0) / r.length];
      const byBlock = new Map<number, SecPlan[]>();
      for (const pl of plans) { if (!pl.layout.plan) continue; const c = cent(pl.ring), bi = PB.blocks.findIndex(k => pointIn(c, k.rings)); if (bi >= 0) byBlock.set(bi, [...(byBlock.get(bi) ?? []), pl]); }
      for (const [bi, ps] of [...byBlock].sort((a, b) => a[0] - b[0]).slice(0, 12)) {
        const nm = this.unitName(bi) || `${bi + 1}`, ring = PB.blocks[bi].rings[0];
        let memo: { doc: Project; v: PlanMap | null } | null = null;
        out.push({ id: `p:aptblk:${nm}`, name: `${tr('Kvartirografiya')} · ${nm}`, on: true, get: () => {
          const doc = this.store.doc; if (memo?.doc === doc) return memo.v;
          const v = blockAptSvg(ps, ring, tr); memo = { doc, v: v ? { svg: v.svg, vb: v.vb, w: v.w, h: v.h, scale: v.scale, north: 0, legend: v.legend, sub: tr('tipik qavat · kvartiralar xonalar soni boʻyicha') } : null }; return memo.v;
        } });
      } }
    // 18.11 (egasi: «albomda aksonometriya turlari va kesimlar boʻlsin — hammasi loyihaga tegishli»): aksonometriya — sahnadan.
    // 22.12 (egasi: «model aniq koʻrinmayapti, atrofdagi qora modellar qoʻshilib qolgan, kadr yirikroq boʻlsin»): suratlar scene/maket.ts da,
    // sahifalar va navbat — chizmadon/albom/akso.ts, aksoplan.ts
    if (d2.buildings.length) out.push(...this.akso.plans());
    // koʻcha profillari (2-qadam «Kesim chizigʻi») — loyiha koʻchasining haqiqiy kesimi, binolar bilan. 22.12 (egasining doimiy qoidasi):
    // faqat Koʻchasozning oʻz grafikasida (kskesim) — oldin oʻrniga oddiy sxema tushib qolardi va tayyor boʻlgach ham almashmasdi
    for (const c of d2.cuts ?? []) out.push({ id: `p:cut:${c.id}`, name: `${tr('Koʻcha profili')} ${c.label}–${c.label}`, on: true, role: 'section', get: fit => kskPlan(this.store.doc, c.id, tr, fit) });
    // kesim va fasad (5-qadam «Kesim va fasad») — loyiha va atrof binolari. 22.12: ingichka tasma oʻrniga yirik masshtabda, qatorlarga boʻlinib,
    // Koʻchasoz kesimlari grafikasida — chizmadon/albom/kesim.ts (Varaqlardagi kesim oʻzgarmagan)
    for (const c of d2.sections ?? []) out.push({ id: `p:sec:${c.id}`, name: `${tr('Kesim va fasad')} ${c.label}–${c.label}`, on: true, role: 'section', get: fit => kesimPlan(this.store.doc, this.sheetCtx(), c.id, tr, fit) });
    // past qavatli uylar: har tur, har qavat (02.11)
    for (const [ti, T] of houseTypes(d2).entries()) for (let fl = 1; fl <= T.floors; fl++) {
      const title = `${tr(T.name)} · ${tf('${n}-qavat', { n: fl })}`;
      let memo: { doc: Project; v: PlanMap | null } | null = null;
      out.push({ id: `p:uy:${T.key}:${fl}`, name: `${tr('Uy rejasi')} · ${ti + 1}-${tr('tur')} · ${title}`, on: true, get: () => {
        const doc = this.store.doc; if (memo?.doc === doc) return memo.v;
        const P = housePlan(T.ring, T.floors, fl, { style: T.hovli ? 'milliy' : 'zamonaviy', plot: T.plot, north: [0, 1], edit: doc.buildings.find(b => b.id === T.bid)?.house ?? {} });
        let v: PlanMap | null = null;
        if (P) { const r = housePlanSvg(P, T.ring, T.plot, { scale: 100, title, north: [0, 1], label: tr, joint: T.joint }), inner = r.svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
          v = { svg: inner, vb: [0, 0, r.widthMm, r.heightMm], w: r.widthMm, h: r.heightMm, scale: 100, contain: true, sub: `${T.n} ${tr('uy')}` }; }
        memo = { doc, v }; return v;
      } });
    }
    return out;
  }

  /**
   * Chizma aksonometriyasi: uslub — chizmaniki (oq maket, funksiya, fasad, figura-fon, qoralama), sahnaning ish holati
   * (izolyatsiya, tanlov, kesim, kvartira ranglari, insolyatsiya, «Sodda») chizmaga tushmaydi (04.11, egasi); keyin hammasi qaytadi.
   */
  /** 17.12: Chizmadon ochiqligida akso rasmlari navbat bilan (ochilishda sahna 5 marta qayta qurilmasin); 22.12 — chizmadon/albom/aksoplan.ts */
  private chAxoCb: ((ids: string[]) => void) | null = null;
  private akso = new AksoNavbat({
    scene: () => this.scene, doc: () => this.store.doc, same: sameModel, look: () => this.styleEff, gs: () => this.chGs,
    demo: () => (this.scene.inSite.length ? this.demolition() : { kept: 0, gone: 0 }), ready: ids => this.chAxoCb?.(ids), tr,
  });
  /** c77: oxirgi varaq aksonometriyasi rasmidagi binolar (rasmda bosib tanlash uchun) */
  private axoPicksLast: AxoPick[] = [];
  /** 17.12 (egasi): varaqlarga oʻtishdan oldingi sahna akso burchagi (sahna akso koʻrinishida boʻlmagan boʻlsa — null) */
  private axoAngLast: { az: number; tilt: number } | null = null;
  private rememberAxo(): void { this.axoAngLast = this.scene.view === 'axo' ? this.scene.axoAngle() : null; }
  private axoShot(look: string | undefined, viewId: string | undefined, detail: boolean, ratio: number, labels = false, gs?: string, edit?: AxoEdit, ang?: { az: number; tilt: number }, land = true): string {
    const sc = this.scene, doc = this.store.doc, cam = sc.getCamera(), prevD = sc.detail, map: Record<string, SceneStyle> = { oq: 'arctic', funksiya: 'funksiya', fasad: 'albom', figura: 'minimal', qoralama: 'arctic', qavatlilik: 'arctic', kontekst: 'arctic', demontaj: 'arctic' };
    // 06.11 (akso uslublari 4–6): qavatlilik, loyiha va kontekst, saqlanadi/buziladi — oq maket ustida bitta urgʻu
    const paint = look === 'qavatlilik' || look === 'kontekst' || look === 'demontaj' ? look : null;
    try {
      return sc.drawingShot(() => {
        sc.setGStyleOverride(gs ?? null); sc.setStyle(map[look ?? 'oq'] ?? 'arctic'); sc.setPaint(paint); sc.setDetail(look === 'qoralama' || paint ? false : detail);
        const v = doc.views.find(x => x.id === viewId); if (v) sc.setCamera(v); else { if (sc.view !== 'axo') sc.setView('axo'); sc.frameDoc(doc); if (ang) { sc.setAxoAngle(ang.az, ang.tilt); sc.fitAxo(doc, ratio); } }   // 17.12: varaqning oʻz burchagi
        // c77: varaq muharriri (qatlamlar, ranglar, material, tom yozuvlari) — faqat shu rasmda
        sc.setAxoApply(resolveAxo(edit, look, doc.buildings, u => tr(useDef(u).name), tf));
        const url = sc.snapshot(ratio); this.axoPicksLast = sc.axoPicks(ratio); return url;
      }, { labels, land });
    } finally { sc.setAxoApply(null); sc.setPaint(null); sc.setGStyleOverride(null); sc.setLook(this.styleEff); sc.setDetail(prevD); sc.setCamera(cam); }
  }
  /** Akso varagʻi legendasi — faqat sahnada bor toifalar (uslub 4–6) */
  private axoLegend(look: string | undefined): LegendItem[] {
    if (look !== 'qavatlilik' && look !== 'kontekst' && look !== 'demontaj') return [];
    const doc = this.store.doc, d = this.scene.inSite.length ? this.demolition() : null;
    return paintLegend(look, doc.buildings.filter(b => b.floors > 0), d?.kept ?? 0, d?.gone ?? 0);
  }

  /** 10.12: «Albom tarkibi» — qaysi tahlil natijasi bor; 11.12 (albom tekshiruvi 5): xizmat obyektlari va bekatlar ham */
  private albumHas(): Omit<AlbumHas, 'social' | 'limits'> {
    const doc = this.store.doc;
    let svc: Record<string, boolean> | undefined;
    try { const s = this.svcSheet(); if (s.length) svc = Object.fromEntries(s.map(x => [x.id, x.src.length > 0])); } catch { /* nomaʼlum — varaq «bor» */ }
    const stops = (this.svc.poi?.pois ?? []).some(p => p.kind === 'bekat' || p.kind === 'metro') || doc.pois.some(q => q.kind === 'bekat' || q.kind === 'metro');
    // 11.12: bosh reja va kadastr — varaq chizadigan maʼlumot bormi (faqat qatlam roʻyxatda borligi emas)
    return { wind: !!this.windNow(), heat: !!this.heatCache, relief: !!this.gradeTerrain(), insol: !!this.insolGrid, svc, stops, genplan: !!this.genplanSheet(), kadastr: !!this.kadastrSheet() };
  }
  /**
   * 11.12 (albom tekshiruvi 5, egasi «ok» maketga): «Albom tarkibi» → «Yuklab toʻldirish» — mavjud yuklash va hisoblarni chaqiradi
   * (1-qadam atrofi va relyefi, 9-qadam atrof obyektlari, 6-qadam iqlimi, insolyatsiya, yuza qizishi). Soʻralmasa hech narsa yuklanmaydi.
   */
  private async albumFill(k: FillKind): Promise<FillRes> {
    const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
    const until = async (f: () => boolean, ms: number) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await wait(300); return f(); };
    try {
      switch (k) {
        case 'ctx': {
          if (!this.store.doc.context.loaded) this.run(() => this.store.dispatch({ type: 'setContext', patch: { loaded: true } }));
          await wait(400); await until(() => !this.ctx.busy, 180_000);
          // atrof bor, relyef yoʻq (avval yiqilgan) — bir marta qayta yuklash
          if (!this.gradeTerrain() && this.ctxMgr.current && !this.ctxMgr.current.terrain && !this.ctx.err) { await this.ensureContext(true); await until(() => !this.ctx.busy, 180_000); }
          return this.gradeTerrain() ? 'ok' : this.ctx.err ? 'err' : 'none';
        }
        case 'poi': {
          await this.loadPoi(); this.runServices(true);
          const h = this.albumHas();
          return Object.values(h.svc ?? {}).some(Boolean) || h.stops ? 'ok' : this.svc.err ? 'err' : 'none';
        }
        case 'wind': {
          await this.loadClimate();
          await until(() => { if (!this.windNow()) this.loadEra(); return !!this.windNow() || this.era?.v?.kind === 'none'; }, 60_000);
          return this.windNow() ? 'ok' : 'err';
        }
        case 'layers': {
          // 1-qadamdagi «Shahar bosh rejasini yuklash» va «Kadastr uchastkalarini yuklash» bilan bir xil (loyiha atrofi uchun)
          const bb = () => bboxAround(this.store.doc.origin, this.store.doc.context.radius);
          if (!this.genplanSheet()) await this.ul.loadGenplan(bb(), tr('Shahar bosh rejasi'));
          if (!this.kadastrSheet()) await this.ul.loadKadastr(bb(), tr('Yer uchastkalari (kadastr)'));
          this.renderPanel();
          if (this.genplanSheet() || this.kadastrSheet()) return 'ok';
          return /topilmadi/.test(this.ul.gp.err) && /topilmadi/.test(this.ul.kd.err) ? 'none' : 'err';
        }
        case 'insol': { if (!this.store.doc.site) return 'none'; await this.runInsolation(); return this.insolGrid ? 'ok' : 'skip'; }
        case 'heat': { const prev = this.mapKind; await this.runMap('issiq'); if (prev !== 'issiq') await this.runMap(prev); return this.heatCache ? 'ok' : 'err'; }
      }
    } catch { return 'err'; }
    return 'err';
  }

  private openGraphics(start?: number): void {
    const doc = this.store.doc;
    openGraphics({ doc, ctx: this.sheetCtx(), svc: () => this.svcSheet(), insol: () => this.insolSheet(), aptInsol: () => this.aptInsolView()?.at ?? null, runAptInsol: async () => { await this.runApts(); return this.aptInsolView()?.at ?? null; }, wind: () => this.windSheet(), gmap: k => this.gmapSheet(k), grade: () => this.gradeSheet(), cost: () => this.costSheetIn(), feas: () => this.feasIn(), sens: () => this.sensIn(), swot: () => this.swotIn(), tia: () => this.tiaIn(), has: () => this.albumHas(), fill: k => this.albumFill(k), ctxNow: () => this.sheetCtx(), layersNow: () => ({ genplan: this.genplanSheet(), kadastr: this.kadastrSheet() }), start, views: doc.views.map(v => ({ id: v.id, name: v.name })),
      axo: (look, viewId, detail, ratio, labels, gs, edit, ang) => this.axoShot(look, viewId, detail, ratio, labels === true, gs, edit, ang), axoAngle: () => this.axoAngLast,
      axoLegend: look => this.axoLegend(look),
      axoPicks: () => this.axoPicksLast, axoLayers: () => this.scene.axoLayers(),
      save: (sheets, styles) => this.run(() => this.store.dispatch({ type: 'setSheets', sheets, styles }, 'sheets')),
      treeInv: trees => { this.run(() => this.store.dispatch({ type: 'setTreeInv', trees })); return this.store.doc; },
      toChizmadon: (svg, name, scale, north) => { const m = mapOnly(svg, scale); if (!m) return; this.openCh({ name, kind: 'sheet', svg: m.svg, vb: m.vb, w: m.w, h: m.h, scale: m.scale, north }); },
      dxf: () => { const keep = new Set(doc.keep); download(`${safe(doc.name)}.dxf`, toDxf(this.store.doc, this.scene.inSite.filter(b => keep.has(b.id)), getLang() === 'uz' ? undefined : tr), 'application/dxf'); } });
  }

  /* ---------- xarita yozuvlari: masshtab chipi, qisqargan yozuvlar, «Yer uchastkalari» jadvali (4.1) ---------- */
  private plotFilter: 'all' | 'short' = 'all';
  private renderLblBar(): void {
    const st = this.scene.labelStats, el = this.el.lblbar; if (!el) return;
    const n = Math.round(st.scale), r = n >= 10000 ? Math.round(n / 1000) * 1000 : n >= 1000 ? Math.round(n / 100) * 100 : Math.round(n / 10) * 10;
    el.replaceChildren(
      this.scene.isolated ? h('button', { class: 'btn btn-sm', id: 'isoExit', title: tr('Izolyatsiyadan chiqish'), onclick: () => this.setIso(null) }, ...icl(Editor.ISO_IC, tf('Izolyatsiya: ${n}', { n: this.isoName })), svgIcon(IC.x)) : '',
      h('span', { class: 'chip', id: 'scaleChip', title: tr('Ekran masshtabi (96 dpi hisobida)') }, `≈ 1:${r.toLocaleString('ru-RU')}`),
      st.short ? h('button', { class: 'btn btn-sm', id: 'lblShort', onclick: () => { this.plotFilter = 'short'; this.plotsReq = true; this.openPlots(); } }, ...icl('<path d="M4 5h16v14H4zM4 10h16M10 5v14"/>', tf('${n} ta yozuv qisqargan — jadval', { n: st.short }))) : '');
    if (this.el.drawer.dataset.kind === 'plots' && !this.el.drawer.hidden) this.openPlots(true);
  }
  private openPlots(keep = false): void {
    const d = this.el.drawer, plan = this.plan(), st = this.scene.labelStats, hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
    if (!keep && d.dataset.kind === 'plots' && !d.hidden && !this.plotsReq) { d.hidden = true; return; }
    this.plotsReq = false;
    d.dataset.kind = 'plots'; d.hidden = false;
    const idx = new Map<number, number>();
    const rows = plan.blocks.map((b, i) => { const n = (idx.get(b.blockKey) ?? 0) + 1; idx.set(b.blockKey, n); return { i, b, code: b.parcelId ? `D-${b.blockKey + 1}.${n}` : `D-${b.blockKey + 1}`, lv: st.levels[i] ?? 3 }; });
    const short = rows.filter(r => r.lv < 3).length, list = this.plotFilter === 'short' ? rows.filter(r => r.lv < 3) : rows;
    const cnt = new Map<string, number>(); plan.blocks.forEach(b => cnt.set(b.use, (cnt.get(b.use) ?? 0) + 1));
    const daha = new Set(plan.blocks.map(b => b.blockKey)).size, ha = plan.blocks.reduce((a, b) => a + b.area, 0) / 1e4;
    d.replaceChildren(
      h('div', { class: 'dhead' }, h('h3', {}, tr('Yer uchastkalari')), h('span', { class: 'chip' }, String(rows.length)), h('button', { class: 'ib sm', 'aria-label': tr('Yopish'), onclick: () => { d.hidden = true; } }, svgIcon(IC.x))),
      h('div', { class: 'regw' },
        h('div', { class: 'seg sm', role: 'group', id: 'plotSeg' },
          h('button', { 'aria-pressed': this.plotFilter === 'all', onclick: () => { this.plotFilter = 'all'; this.openPlots(true); } }, tr('Hammasi')),
          h('button', { 'aria-pressed': this.plotFilter === 'short', onclick: () => { this.plotFilter = 'short'; this.openPlots(true); } }, `${tr('Yozuvi qisqargan')} · ${short}`)),
        h('span', { class: 't-small' }, tr('Kod · funksiya · maydon, ga. Qatorni bosing — xarita shu uchastkaga boradi.')),
        h('div', { class: 'group', id: 'plotList' }, ...list.map(r => h('button', { class: 'li', 'data-plot': r.i, 'aria-pressed': r.i === this.selBlock, style: r.i === this.selBlock ? 'background:var(--sel-soft)' : '', onclick: () => { this.selBlock = r.i; this.scene.selectBlock(r.i); this.scene.frameRings(r.b.rings); this.openPlots(true); if (this.step.id === 'parsel' || this.step.id === 'hajm') this.renderPanel(); } },
          h('i', { style: `width:12px;height:12px;border-radius:3px;flex:none;background:${hex(this.zcol(r.b.use))}` }),
          h('span', { class: 'mono', style: 'min-width:64px' }, r.code), h('span', { class: 'k' }, tr(useDef(r.b.use).name)), h('span', { class: 'v num' }, fmt(r.b.area / 1e4, 2))))),
        h('div', { class: 'glabel' }, h('span', {}, tr('Shartli belgilar'))),
        h('div', { class: 'leg' }, ...[...cnt].sort((a, b) => b[1] - a[1]).map(([u, n]) => h('div', {}, h('i', { style: `background:${hex(this.zcol(u))}` }), h('span', {}, tr(useDef(u as Use).name)), h('b', {}, String(n))))),
        h('span', { class: 't-small' }, `${tr('Daha')} ${daha} · ${tr('uchastka')} ${rows.length} · ${fmt(ha, 1)} ga`)));
  }
  private plotsReq = false;

  /* ---------- koʻrsatkichlar va meʼyorlar ---------- */
  /** koʻrsatkichlar: 4 asosiy koʻrinadi, «Barcha koʻrsatkichlar» — 8 ta; «Meʼyorlar» — pastki oyna (reyestr) */
  private kpiAll = false;
  private panelDirty = false;
  private typingInPanel(): boolean {
    const ae = document.activeElement as HTMLInputElement | null;
    return !!ae && this.el.panel.contains(ae) && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes(ae.type)));
  }
  /** 04.12 (sinov 17-band): uchastka × shahar bosh rejasi zonalari — hujjatga qisqa xulosa (norma «genplan-zone», SWOT, varaqlar uchun) */
  private gpSyncKey = '';
  private gpSiteSync(): void {
    const doc = this.store.doc, m = (doc.userLayers ?? []).find(isGenplanLayer);
    if (!m || !doc.site) { if (doc.gpSite) queueMicrotask(() => this.store.amend({ type: 'setGpSite', gp: null })); return; }
    const fs = this.ul.data.get(m.id); if (!fs) return;
    const sig = siteSig(doc.site), key = `${m.id}|${fs.length}|${sig}`;
    if (key === this.gpSyncKey) return;
    this.gpSyncKey = key;
    if (doc.gpSite && doc.gpSite.layer === m.id && doc.gpSite.n === fs.length && doc.gpSite.site === sig) return;
    const parts = gpSiteParts(doc.origin, doc.site, fs);
    queueMicrotask(() => this.store.amend({ type: 'setGpSite', gp: { layer: m.id, n: fs.length, site: sig, parts, at: new Date().toISOString() } }));
  }
  private renderKpi(): void {
    const c = this.last; if (!c) return;
    this.gpSiteSync();
    this.schedulePlanChecks();
    setExportArea(c.d.siteHa ?? 0); setExportProject(this.store.doc.id);   // narx × k = √(ga/3), loyiha shifti
    hududKuzat(this.store.doc, id => { if (this.store.doc.id === id) this.store.amend({ type: 'hududSanaldi' }); });   // foydalanish xaritasi
    const d = c.d, dens = abroadRules(c.results.filter(r => r.id === 'density-84'), this.normSet(), this.store.doc.settings.normOn)[0];
    const k = (label: string, v: string, s?: string, id?: string, x = false, x2 = false) => h('div', { class: `kpi${x ? ' x' : ''}${x2 ? ' x2' : ''}${v === '—' ? ' bosh' : ''}`, 'data-s': s, id }, h('b', {}, v), h('span', {}, tr(label)));
    const open = !this.el.drawer.hidden;
    this.el.kpi.classList.toggle('all', this.kpiAll);
    this.scene.setHoverBuildings(this.store.doc, null);   // qator almashganda eski katak «chiqdi» hodisasini bermaydi: koʻk qobiq osilib qolardi
    this.el.kpi.replaceChildren(
      k('Uchastka, ga', d.siteHa ? fmt(d.siteHa, 2) : '—', undefined, 'kSite'),
      ...(d.balance ? [k('Yaroqli, ga', fmt(d.balance.usableHa, 2), undefined, 'kUsable')] : []),   // 02.11: cheklovlar boʻlsa — qurilishga yaroqli maydon
      k('GFA, m²', d.gfa ? fmt(d.gfa) : '—', undefined, 'kGfa'),
      // 04.11 (audit): UMN — 66-band boʻyicha (turar joy uchastkasi, eng kattasi); FAR (brutto, butun uchastka) — barcha koʻrsatkichlarda
      (() => { const u = abroadRules(c.results.filter(r => r.id === 'umn-66'), this.normSet(), this.store.doc.settings.normOn)[0]; return k('UMN', u?.value ? fmt(u.value, 2) : '—', u?.status === 'na' ? undefined : u?.status, 'kUmn', false, true); })(),
      k('FAR (brutto)', d.far ? fmt(d.far, 2) : '—', undefined, 'kFar', true),
      k('Qurilish zichligi', d.gsi ? fmt(d.gsi * 100, 0) + ' %' : '—', undefined, undefined, true),
      k('Oʻrt. qavat', d.avgFloors ? fmt(d.avgFloors, 1) : '—', undefined, undefined, true),
      k('Aholi', d.population ? fmt(d.population) : '—', undefined, 'kPop', false, true),
      k('Zichlik, kishi/ga', d.density ? fmt(d.density) : '—', dens?.status, 'kDens', true),
      k('Ish oʻrni', d.jobs >= 1 ? fmt(d.jobs) : '—', undefined, 'kJobs', true),
      h('button', { class: 'ib sm', id: 'kAll', 'aria-label': tr(this.kpiAll ? 'Asosiy koʻrsatkichlar' : 'Barcha koʻrsatkichlar'), title: tr(this.kpiAll ? 'Asosiy koʻrsatkichlar' : 'Barcha koʻrsatkichlar'), 'aria-pressed': this.kpiAll, onclick: () => { this.kpiAll = !this.kpiAll; this.renderKpi(); } }, svgIcon(this.kpiAll ? '<path d="M15 6l-6 6 6 6"/>' : '<path d="M9 6l6 6-6 6"/>')),
      h('button', { class: `btn more${open && this.el.drawer.dataset.kind === 'reg' ? ' on' : ''}`, id: 'kMore', 'aria-expanded': open && this.el.drawer.dataset.kind === 'reg', onclick: () => { const reg = this.el.drawer.dataset.kind === 'reg'; this.el.drawer.dataset.kind = 'reg'; this.el.drawer.hidden = reg ? !this.el.drawer.hidden : false; this.renderKpi(); } }, tr('Meʼyorlar'), (() => { /* 31.10 (A variant, 3-bosqich): holat doim koʻrinadi — mos emaslar soni (xorijda — andoza holatlari bilan) */ /* 13.11: reyestr va Maslahatchi bilan bir xil toʻplam; xonadon rejasi qoidalari (planRules, 50 binoda ~7 s) — faqat allaqachon hisoblangan boʻlsa */ const rs = this.allRules(true), nf = rs.filter(r => r.status === 'fail').length, nr = rs.filter(r => r.status === 'review').length; return h('span', { class: 'kst', id: 'kStat', 'data-s': nf ? 'fail' : nr ? 'review' : 'pass', title: nf ? tf('${n} ta meʼyor mos emas', { n: nf }) : nr ? tf('${n} ta koʻrib chiqish', { n: nr }) : tr('Hammasi mos') }, h('i'), nf ? tf('${n} mos emas', { n: nf }) : nr ? tf('${n} koʻrib chiqish', { n: nr }) : '✓'); })()));
    // 09.12 (egasi, Hektar g‘oyasi 3): koʻrsatkich ustiga kelinsa — unga kiradigan binolar sahnada koʻk
    { const B = this.store.doc.buildings, RES = new Set(['turar', 'yakka', 'aralash']);
      const pick: Record<string, () => string[]> = {
        kGfa: () => B.map(b => b.id), kUmn: () => B.filter(b => RES.has(b.use)).map(b => b.id), kFar: () => B.map(b => b.id),
        kPop: () => B.filter(b => RES.has(b.use)).map(b => b.id), kDens: () => B.filter(b => RES.has(b.use)).map(b => b.id),
        kJobs: () => B.filter(b => !RES.has(b.use) || b.nonRes > 0).map(b => b.id) };
      for (const [id, f] of Object.entries(pick)) { const el = this.el.kpi.querySelector<HTMLElement>('#' + id); if (!el) continue;
        el.classList.add('hov');
        el.onmouseenter = () => { const ids = f(); el.dataset.n = String(ids.length); this.scene.setHoverBuildings(this.store.doc, ids); };
        el.onmouseleave = () => this.scene.setHoverBuildings(this.store.doc, null); } }
    if (!this.el.drawer.hidden && this.el.drawer.dataset.kind === 'reg') this.el.drawer.replaceChildren(h('div', { class: 'dhead' }, h('h3', {}, tr('Meʼyoriy reyestr')), h('button', { class: 'ib sm', 'aria-label': tr('Yopish'), onclick: () => { this.el.drawer.hidden = true; this.renderKpi(); } }, svgIcon(IC.x))), this.register());
    // 04.11 (beqaror testlar): son maydoniga yozilayotganda (masalan uchastka eni) qayta chizilsa, son belgilashi oʻqilmagani uchun yangi
    // qiymat eskisiga qoʻshilib ketardi («120» + «400» → «120400» — uchastka qoʻyilmasdi). Yozuv tugaguncha (fokus paneldan chiqguncha) kutiladi.
    if (['tekshiruv', 'uchastka', 'kocha', 'yashil'].includes(this.step.id)) { if (this.typingInPanel()) this.panelDirty = true; else this.renderPanel(); }
  }

  /** Seysmik boʻlmalar sozlamasi (QMQ 2.01.03-19): maydon balli (SMT xaritasi yoki grunt toifasi, 1.6-band) va yuk koʻtaruvchi tizim (3.1-jadval) */
  private seismicRow(): HTMLElement {
    const S0 = this.store.doc.settings, sys = S0.construct ?? 'monolit', ns = this.normSet(), ua = ns === 'UA', lim = lenLimit(sys, S0.seismic, ns), hl = ua ? heightLimit(sys, S0.seismic, ns) : null, abroad = ns !== 'UZ';
    const set = (patch: Partial<typeof S0>) => this.run(() => this.store.dispatch({ type: 'setSettings', patch }));
    return h('div', { class: 'group', id: 'seisRow' },
      h('div', { class: 'li', style: 'flex-wrap:wrap;gap:8px' },
        h('span', { class: 'k' }, tr('Seysmik boʻlmalar'), h('span', { class: 'sub' }, ua ? tr('ДБН В.1.1-12:2025: ball — А ilova va ЗСР xaritalari. Qavatlar — Г.1-jadval, boʻlma uzunligi — Г.1.3.') : tr('Maydon seysmikligi — SMT xaritasi yoki grunt toifasi boʻyicha (1.6-band, 1.1-jadval). Boʻlma uzunligi — 3.1-jadval.'))),
        ua ? h('span', { class: 't-small', id: 'seisUa', style: 'flex-basis:100%', 'data-izohsiz': !uaSeis(this.store.doc.origin).place }, tr(uaSeisText(uaSeis(this.store.doc.origin)))) : '',
        ...(abroad ? [h('span', { class: 't-small', id: 'seisAbroad', style: 'flex-basis:100%' }, ua ? tr('6 va undan past ball — boʻlma uzunligi cheklanmaydi; 9 va undan yuqori ballda turar joy qurilishiga yoʻl qoʻyilmaydi (ДБН Б.2.2-12:2019, 6.1.24).') : tr('Xorijiy loyiha: ballni oʻz mamlakatingiz meʼyori boʻyicha tanlang. ≤ 6 — seysmik cheklovlar qoʻllanmaydi; 7 va undan yuqori — QMQ 2.01.03-19 chegaralari andoza sifatida.'))] : []),
        h('div', { class: 'seg sm', role: 'group', id: 'seisBall', 'aria-label': tr('Seysmiklik, ball') }, ...(abroad ? [6, 7, 8, 9, 10] : [7, 8, 9, 10]).map(b => h('button', { 'aria-pressed': b === 6 ? S0.seismic < 7 : S0.seismic === b, 'data-ball': b, onclick: () => set({ seismic: b, seismicSet: true, seismicPga: undefined }) }, b > 9 ? '>9' : b < 7 ? '≤ 6' : `${b}`)))),   // 04.11: 3.1-jadval «>9» ustuni; 14.11: xorijda «≤ 6»
      abroad ? this.seisPgaRow() : '',
      abroad ? '' : this.seisPlaceRow(),
      h('div', { class: 'li', style: 'flex-wrap:wrap;gap:8px' },
        h('div', { class: 'seg sm seg-flex', role: 'group', id: 'seisSys', 'aria-label': tr('Yuk koʻtaruvchi tizim') }, ...CONSTRUCT_SYS.map(k => h('button', { 'aria-pressed': sys === k, 'data-sys': k, title: ua ? `${tr(SYS_UA[k].name)} · ${SYS_UA[k].row}` : `${SYS[k].name} · ${SYS[k].row}`, onclick: () => set({ construct: k }) }, tr({ monolit: 'Monolit devor', karkas: 'Karkas', toldirgich: 'Toʻldiruvchili', gisht: 'Gʻisht' }[k])))),
        h('span', { class: 'chip', id: 'seisLim' }, ua ? [lim == null ? tr('boʻlma uzunligi cheklanmagan') : tf('boʻlma ≤ ${l} m', { l: lim }), hl == null ? tr('qavatlar cheklanmagan') : hl.f == null ? tr('qoʻllanmaydi') : tf('≤ ${n} qavat', { n: hl.f })].join(' · ') : lim == null ? tr('NSTT — cheklanmagan') : tf('boʻlma ≤ ${l} m · chiqish ≤ ${p} m', { l: lim, p: SYS[sys].proj }))));
  }
  /** 14.11 (egasi): xorijda PGA (g) → taxminiy ball (core/seismichint) va mamlakat izohi */
  private seisPgaRow(): HTMLElement {
    const S0 = this.store.doc.settings, o = this.store.doc.origin, cc = placeOf(o[0], o[1]).country, hint = cc ? SEIS_HINT[cc] : undefined;
    const inp = h('input', { type: 'number', class: 'input', id: 'seisPga', min: 0, max: 2, step: 0.01, value: S0.seismicPga ?? '', placeholder: '0,20', 'aria-label': tr('PGA, g') }) as HTMLInputElement;
    inp.onchange = () => { const g = Number(String(inp.value).replace(',', '.')); if (!(g > 0 && g <= 2)) return;
      this.run(() => this.store.dispatch({ type: 'setSettings', patch: { seismicPga: g, seismic: pgaToBall(g), seismicSet: true } })); };
    return h('div', { class: 'li', id: 'seisPgaRow', style: 'flex-wrap:wrap;gap:8px' },
      h('span', { class: 'k' }, tr('PGA, g'), h('span', { class: 'sub', id: 'seisHint' }, hint ? (hint.code ? `${hint.code}: ` : '') + tr(SCALE_TXT[hint.scale]) : tr('Mamlakat meʼyoridagi PGA (g) yoki ballni kiriting'))),
      h('span', { class: 'unit', style: 'width:96px' }, inp, h('span', {}, 'g')),
      S0.seismicPga != null ? h('span', { class: 'chip warn', id: 'seisPgaBall' }, tf('≈ ${b} · taxmin', { b: S0.seismic < 7 ? '≤ 6' : S0.seismic > 9 ? '>9' : String(S0.seismic) })) : '',
      this.seisSuggest());
  }
  /** 14.11 (2-bosqich): GSHAP 1999 boʻyicha taklif — faqat koʻrsatiladi, «Qabul qilish» bosilsa ball qoʻyiladi */
  private seisSuggest(): HTMLElement {
    const box = h('span', { id: 'seisSug', style: 'display:flex;gap:6px;align-items:center;flex-basis:100%' });
    const o = this.store.doc.origin;
    void suggestBall(o[0], o[1]).then(b => {
      if (b == null || !box.isConnected) return;
      const S = this.store.doc.settings, lbl = b < 7 ? '≤ 6' : b > 9 ? '>9' : String(b);
      box.append(h('span', { class: 't-small', title: 'Giardini, Grünthal, Shedlock, Zhang (1999). The GSHAP Global Seismic Hazard Map. Annali di Geofisica 42(6) · gmo.gfz.de — rasmiy xarita emas' }, tf('GSHAP 1999 boʻyicha ≈ ${b} ball · taxmin', { b: lbl })),
        S.seismic === b || (b === 6 && S.seismic < 7) ? h('span', { class: 'chip ok' }, tr('qabul qilingan'))
          : h('button', { class: 'btn btn-sm', id: 'seisSugGo', onclick: () => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { seismic: b, seismicSet: true, seismicPga: undefined } })) }, tr('Qabul qilish')));
    });
    return box;
  }
  /** 04.11 (egasi): past uylar olovbardoshligi — ShNQ 2.07.01-23, 56-jadval ustunlari; UA da — ДБН Б.2.2-12, табл. 15.2 darajalari; faqat past uylar boʻlsa koʻrinadi */
  private fireLowRow(): HTMLElement | string {
    if (!this.store.doc.buildings.some(isLowHouse)) return '';
    const cls: readonly string[] = this.normSet() === 'UA' ? UA_FIRE_CLS : FIRE_CLS, v = Math.min(cls.length - 1, this.store.doc.settings.fireLow ?? 0);
    return h('div', { class: 'group', id: 'fireLowRow' }, h('div', { class: 'li', style: 'flex-wrap:wrap;gap:8px' },
      h('span', { class: 'k' }, tr('Past uylar: olovbardoshlik'), h('span', { class: 'sub' }, tr('Daraja va konstruktiv yongʻin xavfi sinfi — yongʻinga qarshi masofa uchun (ShNQ 2.07.01-23, 56-jadval)'))),
      h('div', { class: 'seg sm', role: 'group', id: 'fireLowSeg', 'aria-label': tr('Past uylar: olovbardoshlik') }, ...cls.map((n, i) => h('button', { 'aria-pressed': v === i, 'data-fc': i, onclick: () => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { fireLow: i as 0 | 1 | 2 | 3 } })) }, n)))));
  }
  /** 22.12 (egasi, DBN 1-toʻplam): UA — shahar zonasi (ДБН Б.2.2-12, табл. 10.5) va elektromobil joylari soni (п. 10.8.34); faqat UA toʻplamida */
  private uaParkRow(): HTMLElement | string {
    if (this.normSet() !== 'UA') return '';
    const S0 = this.store.doc.settings, set = (patch: Partial<typeof S0>) => this.run(() => this.store.dispatch({ type: 'setSettings', patch }));
    const ZN = [['markaz', 'Markaziy'], ['orta', 'Oʻrta'], ['chekka', 'Chekka']] as const;
    const ev = h('input', { type: 'number', class: 'input', id: 'uaEvIn', min: 0, max: 100000, step: 1, value: S0.uaEv ?? '', placeholder: '—', style: 'width:90px',
      onchange: (e: Event) => { const v = (e.target as HTMLInputElement).value.trim(); if (v === '') set({ uaEv: undefined }); else if (+v >= 0 && +v <= 100000) set({ uaEv: Math.round(+v) }); } });
    return h('div', { class: 'group', id: 'uaParkRow' },
      h('div', { class: 'li', style: 'flex-wrap:wrap;gap:8px' },
        h('span', { class: 'k' }, tr('Shahar zonasi'), h('span', { class: 'sub' }, tr('Avtomobil joylari talabi — ДБН Б.2.2-12, 10.5-jadval: markaziy 1,00 / oʻrta 0,80 / chekka 0,50 joy xonadonga (+ mehmonlar 0,15). Bosh rejadan olinadi.'))),
        h('div', { class: 'seg sm', role: 'group', id: 'uaZoneSeg', 'aria-label': tr('Shahar zonasi') }, ...ZN.map(([k, n]) => h('button', { 'aria-pressed': S0.uaZone === k, 'data-uz': k, onclick: () => set({ uaZone: S0.uaZone === k ? undefined : k }) }, tr(n))))),
      h('div', { class: 'li', style: 'flex-wrap:wrap;gap:8px' },
        h('span', { class: 'k' }, tr('Elektromobil joylari'), h('span', { class: 'sub' }, tr('Loyihadagi quvvatlash joylari soni — kamida 10 % (ДБН Б.2.2-12, п. 10.8.34, Зміна № 1).'))),
        h('span', { class: 'unit' }, ev, h('span', {}, tr('joy')))));
  }
  /** 04.11 (egasi): aholi punkti — QMQ 2.01.03-19, 1-ilova; tanlansa ball shu punktdan olinadi */
  private seisPlaceRow(): HTMLElement {
    const S0 = this.store.doc.settings, cur = seisByKey(S0.seisPlace) ?? seisForDistrict(S0.district), ru = ['ru', 'uk', 'kk'].includes(getLang());
    const nm = (p: (typeof SEIS_PLACES)[number]) => (ru ? p.ru : p.n);
    const regs = [...new Set(SEIS_PLACES.map(p => p.r))];
    const sel = dropdown({ id: 'seisPlace', 'aria-label': tr('Aholi punkti (1-ilova)'), onchange: v => { const p = seisByKey(v); if (p) this.run(() => this.store.dispatch({ type: 'setSettings', patch: { seismicSet: true, seisPlace: seisKey(p), seismic: p.b } })); } }, [
      ...(cur ? [] : [{ value: '', label: tr('Aholi punktini tanlang'), selected: true, disabled: true }]),
      ...regs.flatMap(r => { const g = (demoRow(r)?.name ?? r).replace(/\s+/g, ' '); return SEIS_PLACES.filter(p => p.r === r).sort((a, b) => nm(a).localeCompare(nm(b))).map(p => ({ value: seisKey(p), label: `${nm(p)} — ${p.b}${p.z ? '*' : ''}`, selected: !!cur && seisKey(p) === seisKey(cur), group: g })); })]);
    const diff = cur && cur.b !== S0.seismic;
    return h('div', { class: 'li', id: 'seisPlaceRow', style: 'flex-wrap:wrap;gap:8px' },
      h('span', { class: 'k' }, tr('Aholi punkti (1-ilova)'), h('span', { class: 'sub', id: 'seisPlaceSub' }, cur
        ? tf('${p}: ${b} ball (II toifa grunt)${s}', { p: nm(cur), b: cur.z ? '9*' : cur.b, s: cur.m ? ' · ' + tr('SMT xaritasi bor') : '' }) + (diff ? ' · ' + tf('maydon ${m} ball — grunt toifasi boʻyicha (1.1-jadval)', { m: S0.seismic > 9 ? '>9' : S0.seismic }) : '')
        : tr('Roʻyxatda yoʻq — ball qoʻlda (2-ilova, xarita)'))),
      sel);
  }
  private regFilter: 'all' | 'fail' | 'review' | 'off' = 'all';
  /** sahnada koʻrsatilgan meʼyor bandi (31.10) */
  private issueId: string | null = null;
  /** Bandni sahnada koʻrsatish yoki tozalash; true — koʻrsatildi */
  private showIssue(r: Result, on: boolean): boolean {
    if (!on || !r.where || r.status === 'pass') { if (this.issueId) { this.issueId = null; this.scene.setIssues(this.store.doc, null); this.issueCard(null); } return false; }
    this.issueId = r.id; this.scene.setIssues(this.store.doc, r.where);
    // roʻyxat oynasi sahnani toʻsmasin: yopiladi, oʻrniga kichik kartochka
    this.el.drawer.hidden = true; this.issueCard(r); return true;
  }
  private issueCard(r: Result | null): void {
    this.el.stage.querySelector('.issuecard')?.remove();
    if (!r) return;
    this.el.stage.append(h('div', { class: 'issuecard glassbar', id: 'issueCard', role: 'status' },
      h('b', { title: tr(r.title) }, tr(r.title)),
      h('button', { class: 'btn btn-sm', id: 'issueList', onclick: () => { this.regOpen = r.id; this.el.drawer.dataset.kind = 'reg'; this.el.drawer.hidden = false; this.renderKpi(); } }, tr('Roʻyxat')),
      h('button', { class: 'btn btn-sm icon-btn btn-ghost', id: 'issueX', 'aria-label': tr('Belgilarni olib tashlash'), title: tr('Belgilarni olib tashlash'), onclick: () => { this.showIssue(r, false); this.renderKpi(); } }, svgIcon(IC.x))));
  }
  /** Hisob yangilanganda koʻrsatilgan band belgilarini yangilash (kamera surilmaydi) */
  private refreshIssue(): void {
    if (!this.issueId) return;
    const r = this.allRules().find(x => x.id === this.issueId);
    if (!r?.where || r.status === 'pass') { this.issueId = null; this.scene.setIssues(this.store.doc, null); this.issueCard(null); } else this.scene.setIssues(this.store.doc, r.where, false);
  }
  private regOpen: string | null = null;
  /** 02.12: uzun roʻyxatlar holati (guruh, «Yana», qidiruv) — qadam paneli qayta chizilganda saqlanadi */
  private ll = { lim: llState(), st: llState(), blk: llState() };
  /** 02.12: «Batafsil» bosilib ochilgan uzun izohlar (sessiya davomida ochiq) */
  private clampOpen = new Set<string>();
  private register(): HTMLElement {
    const all = this.allRules();
    // 12.11 (meʼyorlar toʻplami, 3-bosqich, 2-band): daraja belgilari — Shart (siz kiritdingiz) / Majburiy / Tavsiya / Oʻchiq; saralash — mos emas, koʻrib chiqish, oʻchiq
    const set = this.normSet(), on = this.store.doc.settings.normOn ?? [];
    const lvl = (id: string): 'shart' | 'majburiy' | 'tavsiya' | 'ochiq' | 'tekshirilmagan' | null => isSiteRule(id) ? 'shart' : levelOf(id, set) === 'andoza' ? 'tavsiya' : levelOf(id, set) as 'majburiy' | 'tavsiya' | 'ochiq' | 'tekshirilmagan' | null;
    const off = all.filter(r => lvl(r.id) === 'ochiq'), bad = all.filter(r => r.status === 'fail').length, rev = all.filter(r => r.status === 'review').length;
    // 02.12 (egasi: «tartiblash kerak»): mos emas → koʻrib chiqish → mos → baholanmadi; guruh ichida avvalgi (mavzu) tartibi saqlanadi
    const ORD: Record<Result['status'], number> = { fail: 0, review: 1, pass: 2, na: 3 };
    const rs = (this.regFilter === 'fail' ? all.filter(r => r.status === 'fail') : this.regFilter === 'review' ? all.filter(r => r.status === 'review') : this.regFilter === 'off' ? off : all)
      .map((r, i) => [r, i] as const).sort((a, b) => ORD[a[0].status] - ORD[b[0].status] || a[1] - b[1]).map(x => x[0]);
    const LV: Record<string, [string, string]> = { shart: ['Shart', 'm'], majburiy: ['Majburiy', 'm'], tavsiya: ['Tavsiya', 's'], ochiq: ['Oʻchiq', 'o'], tekshirilmagan: ['tekshirilmagan', 's'] };
    const nSc = siteCondCount(this.store.doc.settings.siteCond);
    const CLS: Record<Result['status'], string> = { pass: 'ok', fail: 'bad', review: 'warn', na: 'na' };
    const slash = (u?: string) => !!u && u.startsWith('/');
    const abroad = this.normSet() !== 'UZ';
    return h('div', { class: 'regw' },
      abroad ? h('div', { class: 'note', id: 'regAbroad' }, tr(this.normSet() === 'UA' ? 'Ukraina toʻplami (PROTOTIP): ДБН Б.2.2-12:2019 qoidalari — majburiy, tavsiya va tekshirilmagan; Oʻzbekiston meʼyorlari bu toʻplamda koʻrsatilmaydi.' : this.store.doc.settings.normSet === 'intl' && placeOf(this.store.doc.origin[0], this.store.doc.origin[1]).norms === 'UZ' ? 'Taqqoslash: Oʻzbekistondagi loyiha xalqaro andoza bilan tekshirilmoqda — natija rasmiy emas. Joy va uchastka → «Meʼyorlar toʻplami».' : 'Loyiha Oʻzbekistondan tashqarida — xalqaro toʻplam: yongʻin, xavfsizlik va zichlik meʼyorlari tavsiya («koʻrib chiqish»), Oʻzbekiston mintaqaviy meʼyorlari (maktab va MTM oʻrinlari, insolyatsiya oraliqlari, maydonchalar) oʻchiq. Binolar orasi — ADG 3F-1 andozasi.')) : '',
      // 04.11 (egasi: interfeysni soddalashtirish, A): hisob shartlari — «Qoʻshimcha» ichida, ekranda — joriy qiymatlar qisqa satrda; jadval darhol koʻrinadi
      (() => { const S0 = this.store.doc.settings, n = (this.normSet() === 'UA' ? 2 : 4) + (this.fireLowRow() ? 1 : 0) + (this.uaParkRow() ? 1 : 0);
        const d = h('details', { class: 'gen-more', id: 'regSet', open: this.openDet.has('regSet') }, h('summary', {}, h('span', { style: 'white-space:nowrap' }, tf('Qoʻshimcha · ${n}', { n })),
          h('span', { class: 't-small', id: 'regSetSum', style: 'margin-left:8px' }, [S0.recon ? tr('Rekonstruksiya') : '', (S0.seismic < 7 ? tr('seysmik emas') : `${S0.seismic > 9 ? '>9' : S0.seismic} ${tr('ball')}`), tr(sysName(S0.construct ?? 'monolit', this.normSet())), this.normSet() === 'UA' ? '' : `${S0.m2PerPerson} m²/${tr('kishi')}`].filter(Boolean).join(' · '))),
        h('div', { class: 'group', id: 'reconRow' }, h('div', { class: 'li' },
        h('span', { class: 'k' }, tr('Rekonstruksiya / renovatsiya'), h('span', { class: 'sub' }, tr('79-band, 2-jadval, 7-izoh: rekonstruksiya, renovatsiya va murakkab shaharsozlik sharoitida insolyatsiya taʼminlansa jadval masofalari ikki barobargacha qisqaradi (≥ 6 m). Seysmik 2·Hmax (8-izoh) ham yarmiga — TALQIN. Yongʻin masofalari qisqarmaydi.'))),
        sw({ id: 'reconOn', label: tr('Rekonstruksiya / renovatsiya'), on: this.store.doc.settings.recon === true, onchange: v => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { recon: v } })) }))),
        // 06.11 (c61, egasi): SMZ daraxt-buta tasmasi — bekor qilingan SanPiN 0350-17, 2.19; 0103-25 da yoʻq — sukut oʻchiq, yoqilsa AMALIYOT
        this.normSet() === 'UA' ? '' : h('div', { class: 'group', id: 'szzBeltRow' }, h('div', { class: 'li' },
        h('span', { class: 'k' }, tr('SMZ daraxt-buta tasmasi (AMALIYOT)'), h('span', { class: 'sub' }, tr('Amaldagi SanQvaN 0103-25 da talab yoʻq. Yoqilsa — bekor qilingan SanPiN 0350-17, 2.19 boʻyicha tekshiriladi (turar joy tomonida ≥ 50 m, zona ≤ 100 m boʻlsa ≥ 20 m); natija «koʻrib chiqish» dan yuqori boʻlmaydi.'))),
        sw({ id: 'szzBeltOn', label: tr('SMZ daraxt-buta tasmasi (AMALIYOT)'), on: this.store.doc.settings.szzBelt === true, onchange: v => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { szzBelt: v } })) }))),
      this.seismicRow(),
      this.fireLowRow(),
      this.uaParkRow(),
      // 04.11 (audit): aholi hisobi — ShNQ 2.07.01-23, 1-jadval (qulaylik darajasi) va 61-band (≥ 16 m²/kishi)
      (() => { if (this.normSet() === 'UA') return ''; const v = this.store.doc.settings.m2PerPerson, opts: [number, string][] = [[20, 'Munitsipal'], [28, 'Oʻrtacha'], [30, 'Ekonom'], [40, 'Biznes']];
        return h('div', { class: 'group', id: 'popRow' }, h('div', { class: 'li', style: 'flex-wrap:wrap;gap:8px' },
          h('span', { class: 'k' }, tr('Uy-joy bilan taʼminlanish'), h('span', { class: 'sub' }, tr('Kishi boshiga kvartira umumiy maydoni, m² — 1-jadval; oʻrtacha — ulushlar boʻyicha (68-band); eng kami 16 (61-band)'))),
          h('div', { class: 'seg sm', role: 'group', id: 'popSeg', 'aria-label': tr('Uy-joy bilan taʼminlanish') }, ...opts.map(([m, n]) => h('button', { 'aria-pressed': v === m, 'data-m2': m, title: `${tr(n)} · ${m} m²`, onclick: () => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { m2PerPerson: m } })) }, `${tr(n)} ${m}`))))); })());
        d.addEventListener('toggle', () => { if ((d as HTMLDetailsElement).open) this.openDet.add('regSet'); else this.openDet.delete('regSet'); });
        return d; })(),
      h('div', { class: 'reg-set', id: 'regSetChips' },
        h('span', { class: 'chip lvl-set' }, tr(set === 'UZ' ? 'Oʻzbekiston · ShNQ' : set === 'UA' ? 'Ukraina · DBN' : 'Xalqaro andoza')),
        nSc ? h('span', { class: 'chip lvl-sc' }, `${tr('Uchastka shartlari')} · ${nSc}`) : '',
        h('button', { type: 'button', class: 'linkbtn', id: 'regSwitch', onclick: () => { this.el.drawer.hidden = true; this.renderKpi(); this.go(STEPS.find(x => x.id === 'uchastka')!); queueMicrotask(() => document.getElementById('secNorms')?.scrollIntoView({ block: 'start' })); } }, tr('Almashtirish'))),
      h('div', { class: 'seg sm', role: 'group', id: 'regSeg', 'aria-label': tr('Saralash') },
        h('button', { 'aria-pressed': this.regFilter === 'all', 'data-f': 'all', onclick: () => { this.regFilter = 'all'; this.renderKpi(); } }, `${tr('Hammasi')} · ${all.length}`),
        h('button', { 'aria-pressed': this.regFilter === 'fail', 'data-f': 'fail', onclick: () => { this.regFilter = 'fail'; this.renderKpi(); } }, `${tr('Mos emas')} · ${bad}`),
        h('button', { 'aria-pressed': this.regFilter === 'review', 'data-f': 'review', onclick: () => { this.regFilter = 'review'; this.renderKpi(); } }, `${tr('Koʻrib chiqish')} · ${rev}`),
        ...(off.length ? [h('button', { 'aria-pressed': this.regFilter === 'off', 'data-f': 'off', onclick: () => { this.regFilter = 'off'; this.renderKpi(); } }, `${tr('Oʻchiq')} · ${off.length}`)] : [])),
      h('div', { class: 'lvl-legend', id: 'regLegend' },
        ...(nSc ? [h('span', {}, h('span', { class: 'lvl m' }, tr('Shart')), tr('siz kiritdingiz'))] : []),
        ...(set === 'UZ' ? [h('span', {}, h('span', { class: 'lvl m' }, tr('Majburiy')), 'ShNQ, QMQ, SanQvaN'), ...(all.some(r => lvl(r.id) === 'tavsiya') ? [h('span', {}, h('span', { class: 'lvl s' }, tr('Tavsiya')), tr('reja qoidasi, amaliyot'))] : [])] : set === 'UA' ? [h('span', {}, h('span', { class: 'lvl m' }, tr('Majburiy')), 'ДБН Б.2.2-12:2019')] : [h('span', {}, h('span', { class: 'lvl s' }, tr('Tavsiya')), tr('xalqaro andoza')), h('span', {}, h('span', { class: 'lvl o' }, tr('Oʻchiq')), tr('mintaqaviy'))])),
      h('div', { class: 'group reg' }, ...rs.map(r => {
        const open = this.regOpen === r.id, st = tr(STATUS_TXT[r.status]);
        const lim = r.limit ? `${r.limit}${r.unit && !slash(r.unit) && /\d/.test(String(r.limit)) ? ' ' + tr(r.unit) : ''}`.replace(/% %/, '%') : ''   /* 22.11: birlik ham tarjima («ta» → pcs); sonsiz talabda («tavsiya») birlik yoʻq */, dl = r.delta ? `${r.delta > 0 ? '+' : ''}${fmt(r.delta)} %` : '';
        const isOff = lvl(r.id) === 'ochiq', anOn = on.includes(r.id);
        return h('div', { class: 'rrow', 'data-rule': r.id },
          h('button', { class: 'li', 'aria-expanded': open, onclick: () => { this.regOpen = open ? null : r.id; this.renderKpi(); } },
            h('span', { class: 'k' }, h('span', {}, tr(r.title), r.where && r.status !== 'pass' ? h('span', { class: 'wherechip', 'data-where': r.id, role: 'button', tabindex: 0, onclick: (e: Event) => { e.stopPropagation(); this.regOpen = r.id; this.showIssue(r, true); this.renderKpi(); }, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); this.regOpen = r.id; this.showIssue(r, true); this.renderKpi(); } }, title: tr('Bosing — sahnada koʻrsatiladi') }, tr('sahnada')) : '')),
            h('span', { class: 'rval' },
              (() => { const L = lvl(r.id); /* 02.12 (egasi): UZ toʻplamida «Majburiy» har qatorda takrorlanmaydi — legendada bor */ return L && !(L === 'majburiy' && set === 'UZ') ? h('span', { class: `lvl ${LV[L][1]}`, 'data-lvl': L }, tr(LV[L][0])) : ''; })(),
              h('span', { class: `chip ${CLS[r.status]}`, 'data-s': r.status, title: st, 'aria-label': st }, h('i'), r.value != null ? h('span', { class: 'num' }, `${fmt(r.value, r.digits ?? 0)}${slash(r.unit) || (r.value === 0 && r.status === 'fail' && r.unit) ? ' ' + tr(r.unit!) : ''}`) : st),
              // 01.11 (egasi: «0 qiymatlar qizil — xatomi?»): talab bor, loyihada esa umuman yoʻq (maktab, MTM, avtoturargoh, bogʻ) — shuni aniq yozamiz
              // 02.12 audit: yopiq qatorda — qiymat va talab bir qatorda; band, farq va «Nega?» qator ochilganda
              lim || (r.value === 0 && r.status === 'fail') ? h('span', { class: 't-small' }, r.value === 0 && r.status === 'fail' ? h('span', { 'data-nol': '', class: 'nw' }, tr('loyihada yoʻq')) : '', r.value === 0 && r.status === 'fail' && lim ? ' · ' : '', lim ? h('span', { class: 'nw' }, tr(lim)) : '') : '')),
          isOff ? h('div', { class: 'row an-row' }, sw({ id: `an-${r.id}`, label: `${tr('Tahlil sifatida yoqish')} — ${tr(r.title)}`, on: anOn, onchange: v => this.run(() => this.store.dispatch({ type: 'setSettings', patch: { normOn: v ? [...on, r.id] : on.filter(x => x !== r.id) } })) }), h('span', { class: 't-small' }, tr('Tahlil sifatida yoqish'))) : '',
          h('div', { class: 'rnote', hidden: !open },
            h('div', { class: 'row rsrc', style: 'gap:8px;align-items:baseline;flex-wrap:wrap;margin-bottom:6px' }, h('span', { class: 'sub mono', style: 'flex:1;min-width:0' }, `${tr(`${r.source.doc} · ${r.source.clause}`)}${r.source.verified ? '' : ` (${tr('tekshirilsin')})`}`), dl ? h('span', { class: 't-small', 'data-dl': '' }, dl) : '',
              this.agentOn && (r.status === 'fail' || r.status === 'review') ? h('span', { class: 'ag-why', 'data-why': r.id, role: 'button', tabindex: 0, title: 'Yordamchidan soʻrash', onclick: (e: Event) => { e.stopPropagation(); this.agentAsk(r); }, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); this.agentAsk(r); } } }, tr('Nega?')) : ''),
            r.note ? h('div', {}, tr(r.note)) : '',
            r.fix ? h('div', { class: 'col fixbox', style: 'margin-top:8px;gap:6px' }, h('span', { class: 't-small' }, tr(r.fix.hint)), h('button', { class: 'btn btn-sm btn-primary', id: `fix-${r.id}`, style: 'align-self:flex-start', onclick: (e: Event) => { e.stopPropagation(); this.applyFix(r.fix!.id); } }, tr(r.fix.label))) : '',
            this.issueId === r.id ? h('div', { class: 'row', style: 'margin-top:6px;gap:6px' },
              h('button', { class: 'btn btn-sm', id: 'issueFrame', onclick: () => r.where && this.scene.setIssues(this.store.doc, r.where) }, tr('Yana koʻrsatish')),
              h('button', { class: 'btn btn-sm btn-ghost', id: 'issueClear', onclick: () => { this.showIssue(r, false); this.renderKpi(); } }, tr('Belgilarni olib tashlash'))) : ''));
      })),
      h('span', { class: 't-small' }, tr('Qatorni bosing — meʼyor bandi va izoh ochiladi. Shartli qatorlar tegishli hisobdan keyin chiqadi.')));
  }

  /* ---------- sahna bilan muloqot ---------- */
  private bindScene(): void {
    const c = this.scene.renderer.domElement;
    let down: { x: number; y: number } | null = null;
    // bino muharriri: devorni itarish / binoni siljitish (sichqoncha bilan)
    let drag: { mode: 'push' | 'move' | 'floor'; id: string; p0: XY; r0: XY[]; edge: number; n: XY; floor: number; tiers0: { from: number; inset: number; edge?: number }[]; key?: string; fixed?: boolean } | null = null, raf = 0, pend: XY | null = null, alt = false;
    // 05.11 (egasi): yopishish, aniq oʻlcham va sudrash yozuvi — core/snapbld
    let buf = '', armed: { id: string; edge: number; r0: XY[] } | null = null;
    const others = (id: string, r: XY[]): XY[][] => {
      const fr = frame(this.store.doc.origin), xs = r.map(p => p[0]), ys = r.map(p => p[1]), x0 = Math.min(...xs) - 40, x1 = Math.max(...xs) + 40, y0 = Math.min(...ys) - 40, y1 = Math.max(...ys) + 40;
      return this.store.doc.buildings.filter(b => b.id !== id && b.floors > 0).map(b => b.footprint.map(fr.toLocal) as XY[]).filter(o => o.some(p => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1));
    };
    const n1 = (v: number) => fmt(Math.round(v * 10) / 10, 1);
    const sizeLabel = (r0: XY[], r: XY[], edge: number): [XY, string] => {
      const s0 = edgeSize(r0, edge), s1 = edgeSize(r, edge), e = edgeOf(r, edge), dd = s1 - s0, m: XY = [(e.a[0] + e.b[0]) / 2 - e.n[0] * Math.min(3, s1 / 3), (e.a[1] + e.b[1]) / 2 - e.n[1] * Math.min(3, s1 / 3)];   // devor yonida, bino ichida — asboblar paneli ostida qolmaydi
      return [m, buf ? tf('Oʻlcham: ${v} m — Enter', { v: buf }) : tf('${a} → ${b} m (${d})', { a: n1(s0), b: n1(s1), d: `${dd >= 0 ? '+' : '−'}${n1(Math.abs(dd))}` })];
    };
    const clearDragUi = () => { buf = ''; armed = null; this.dragKeys = null; this.scene.setDragLabel(null); this.scene.setSnapMark(null); };
    const applySize = (id: string, edge: number, r0: XY[], v: number, key: string): XY[] | null => {
      const fr = frame(this.store.doc.origin), r = pushEdge(r0, edge, pushForSize(r0, edge, v)); if (!r) return null;
      this.run(() => this.store.dispatch({ type: 'updateBuilding', id, patch: { footprint: r.map(fr.toGeo) } }, key)); return r;
    };
    const onDragKey = (e: KeyboardEvent): boolean => {
      const tgt = drag && drag.mode === 'push' ? { id: drag.id, edge: drag.edge, r0: drag.r0 } : armed; if (!tgt) return false;
      if (/^[0-9]$/.test(e.key) || ((e.key === ',' || e.key === '.') && !/[.,]/.test(buf))) { buf += e.key === ',' ? '.' : e.key; }
      else if (e.key === 'Backspace' && buf) buf = buf.slice(0, -1);
      else if (e.key === 'Escape') { if (buf) buf = ''; else { clearDragUi(); return true; } }
      else if (e.key === 'Enter' && buf) {
        const v = parseFloat(buf); buf = '';
        if (Number.isFinite(v) && v >= 3 && v <= 300) {
          const r = applySize(tgt.id, tgt.edge, tgt.r0, v, `dsz-${tgt.id}-${Date.now()}`);
          if (r && drag) drag.fixed = true;
          if (r) { const [m, t] = sizeLabel(tgt.r0, r, tgt.edge); this.scene.setDragLabel(m, t); if (armed) armed = { ...armed, r0: r }; toast(tf('Oʻlcham ${v} m qoʻyildi', { v: n1(v) })); }
        } else toast(tr('Oʻlcham 3–300 m oraligʻida boʻlsin'));
        return true;
      } else return false;
      { const fr = frame(this.store.doc.origin), b = this.store.doc.buildings.find(x => x.id === tgt.id); if (b) { const [m, t] = sizeLabel(tgt.r0, b.footprint.map(fr.toLocal), tgt.edge); this.scene.setDragLabel(m, t); } }
      return true;
    };
    let rdown: { x: number; y: number } | null = null;
    // koʻcha nuqtasini sudrash (uchlari yoʻllarga yopishadi)
    let hdrag: { hs: NonNullable<ReturnType<Editor['handleSet']>>; i: number; a0: XY[]; key: string } | null = null;
    let fdrag: { id: string; y0: number; floors0: number; pxPerM: number; key: string } | null = null;
    // Shift + sudrash — ramka bilan tanlash
    let box: { x: number; y: number; el: HTMLDivElement } | null = null;
    c.addEventListener('contextmenu', e => e.preventDefault());
    // Windows da `contextmenu` tugma qoʻyib yuborilganda, ilova menyusi ochilgach keladi va sahnaga emas, kursor ostidagi elementga tushadi:
    // sahnada boshlangan oʻng bosishning brauzer menyusi qayerda tugashidan qatʼi nazar bekor qilinadi, keyingi bosishgacha
    c.addEventListener('pointerdown', e => {
      if (e.button !== 2) return; const t = new AbortController();
      document.addEventListener('contextmenu', q => q.preventDefault(), { capture: true, signal: t.signal });
      document.addEventListener('pointerdown', () => t.abort(), { capture: true, signal: t.signal });
    });
    const ushla = new Ushla({
      mumkin: e => !this.tool && this.mode === 'select' && !this.sframe && !this.sahna && !this.world.open && !document.querySelector('.gx') && !this.handleAt(e.clientX, e.clientY),
      top: (x, y) => this.obyektTop(x, y),
      sudraladi: () => !!(drag || hdrag || fdrag),
      kut: (u, ms, q) => { const b = this.el.scene.getBoundingClientRect(); if (u) this.konturOl().chiz(shakl(this.store.doc, u, this.manba, this.yerH), ms, q ? { x: q.x - b.left, y: q.y - b.top, barmoq: q.barmoq } : null); else if (this.quti?.ochiq) this.quti.qayta(); else this.kontur?.qayt(); },
      ushladi: (u, q) => { drag = null; pend = null; hdrag = null; fdrag = null; down = null; clearDragUi(); this.scene.setOrbit(false); navigator.vibrate?.(8); this.qutiOch(u, q.barmoq); },
    });
    c.addEventListener('wheel', () => ushla.bekor(), { passive: true });
    c.addEventListener('pointercancel', e => { if (ushla.qoy(e)) this.scene.setOrbit(true); });
    // koʻcha nuqtasini ikki marta bosish — nuqta oʻchadi (kamida 2 nuqta qoladi)
    c.addEventListener('dblclick', e => { if (this.telmi) return;
      const hd = this.handleAt(e.clientX, e.clientY), hs = this.handleSet(); if (!hd || hd.ins || hd.floor || !hs || hs.pts.length <= hs.min) return;
      this.selVtx = null; hs.apply(hs.pts.filter((_, k) => k !== hd.i), `hdel-${Date.now()}`);
    });
    c.addEventListener('pointerdown', e => { if (this.telmi) { down = null; rdown = null; return; }
      ushla.bos(e);
      if (this.buyruq?.korinmoqda || this.quti?.korinmoqda) { down = null; rdown = null; return; }   // sahnada taklif — faqat kamera va bosib turish
      if (e.button === 2) { rdown = { x: e.clientX, y: e.clientY }; return; }
      if (e.button !== 0) return;
      down = { x: e.clientX, y: e.clientY };
      if (armed || buf) clearDragUi();
      alt = e.altKey;
      if (e.shiftKey && !this.tool) {
        const el = h('div', { class: 'selbox', 'aria-hidden': 'true' }) as HTMLDivElement; document.body.append(el);
        box = { x: e.clientX, y: e.clientY, el }; this.scene.setOrbit(false); c.setPointerCapture(e.pointerId); return;
      }
      { const hd = this.handleAt(e.clientX, e.clientY), hs = hd && this.handleSet();
        if (hd && hs) {
          if (hd.floor && hs.floor) {
            // qavat tutqichi: vertikal sudrash — qavatlar soni (ekran piksel / metr tepaga qarab)
            const b = this.store.doc.buildings.find(x => x.id === hs.floor!.bid)!, s0 = this.scene.toScreen(hs.floor.c[0], hs.floor.c[1], hs.floor.z), s1 = this.scene.toScreen(hs.floor.c[0], hs.floor.c[1], hs.floor.z + 10);
            fdrag = { id: b.id, y0: e.clientY, floors0: b.floors, pxPerM: (s0.y - s1.y) / 10 > 0.8 ? (s0.y - s1.y) / 10 : 14 / this.store.doc.settings.floorHeight /* Rejada balandlik koʻrinmaydi — bir qavat = 14 px */, key: `fl-${b.id}-${Date.now()}` }; this.scene.setOrbit(false); c.setPointerCapture(e.pointerId); return;
          }
          if (hd.ins && hs.floor && !e.altKey) {
            // bino oʻrtasidagi nuqta: devor parallel suriladi (geometriya qiyshaymaydi); yangi burchak — Alt bilan
            const g1 = this.scene.pick(e.clientX, e.clientY), b = this.store.doc.buildings.find(x => x.id === hs.floor!.bid);
            if (g1 && b) { const r0 = hs.pts, n0 = r0.length, ed = (hd.i - 1 + n0) % n0, a0 = r0[ed], q0 = r0[(ed + 1) % n0], L0 = Math.hypot(q0[0] - a0[0], q0[1] - a0[1]) || 1, ccw0 = signedArea(r0) > 0;
              drag = { mode: 'push', id: b.id, p0: g1, r0, edge: ed, n: [(ccw0 ? 1 : -1) * (q0[1] - a0[1]) / L0, (ccw0 ? -1 : 1) * (q0[0] - a0[0]) / L0], floor: 0, tiers0: b.tiers ?? [] };
              this.dragKeys = onDragKey; this.scene.setOrbit(false); c.setPointerCapture(e.pointerId); return; }
          }
          const a = hs.pts.slice(), n = a.length;
          if (hd.ins) { const p = a[hd.i - 1], q = a[hd.i % n]; a.splice(hd.i, 0, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); }
          hdrag = { hs, i: hd.i, a0: a, key: `hv-${hs.id}-${Date.now()}` }; this.scene.setOrbit(false); c.setPointerCapture(e.pointerId); return;
        } }
      if (this.dragMode === 'yoq' || !this.sel || this.tool) return;
      if (this.plami && e.pointerType === 'touch' && !this.planshet?.qalamda) return;   // planshetda barmoq chizmani suradi, binoni qalam tortadi
      const hit = this.scene.pickBuildingHit(e.clientX, e.clientY), g0 = this.scene.pick(e.clientX, e.clientY);
      if (!hit || hit.id !== this.sel || !g0 || (this.dragMode === 'floor' && !hit.wall)) return;
      // avto: devor — itarish, tom — siljitish
      const mode: 'push' | 'move' | 'floor' = this.dragMode === 'floor' ? 'floor' : hit.wall && !this.qulfli(this.store.doc.buildings.find(x => x.id === this.sel)!) ? 'push' : 'move';   // qulflangan bino devoridan ushlansa ham siljiydi
      const doc = this.store.doc, fr = frame(doc.origin), b = doc.buildings.find(x => x.id === this.sel)!, r0 = b.footprint.map(fr.toLocal), n = r0.length;
      let floor = 0;
      if (this.dragMode === 'floor') {
        floor = floorAt(doc.settings, b, hit.y - Math.min(...r0.map(p => this.scene.H(p[0], p[1]))));
        this.scene.setSelFloor(floor); this.renderInspector();
        if (floor < 2) { toast('1-qavat sudralmaydi — «Qavat devori» rejimini oʻchirib, devorni torting'); return; }
      }
      let edge = 0, bd = Infinity;
      for (let k = 0; k < n; k++) { const a = r0[k], q = r0[(k + 1) % n], dx = q[0] - a[0], dy = q[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((hit.p[0] - a[0]) * dx + (hit.p[1] - a[1]) * dy) / L2)), d = Math.hypot(a[0] + t * dx - hit.p[0], a[1] + t * dy - hit.p[1]); if (d < bd) { bd = d; edge = k; } }
      const a = r0[edge], q = r0[(edge + 1) % n], L = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, ccw = signedArea(r0) > 0;
      drag = { mode, id: b.id, p0: g0, r0, edge, n: [(ccw ? 1 : -1) * (q[1] - a[1]) / L, (ccw ? -1 : 1) * (q[0] - a[0]) / L], floor, tiers0: b.tiers ?? [] };
      if (mode === 'push') this.dragKeys = onDragKey;
      this.scene.setOrbit(false); c.setPointerCapture(e.pointerId);
    });
    const applyDrag = () => {
      raf = 0; if (!drag || !pend) return;
      const doc = this.store.doc, fr = frame(doc.origin), dx = pend[0] - drag.p0[0], dy = pend[1] - drag.p0[1];
      let r: XY[] | null;
      if (drag.mode === 'floor') {
        // shu qavatdan yuqorisi: + tashqariga (konsol), − ichkariga (terrasa) — faqat shu devor
        const d = Math.round((dx * drag.n[0] + dy * drag.n[1]) * 2) / 2, f = drag.floor, e = drag.edge;
        const tiers = [...drag.tiers0.filter(t => !(t.from === f && t.edge === e)), ...(d ? [{ from: f, inset: Math.max(-12, Math.min(12, -d)), edge: e }] : [])];
        this.run(() => this.store.dispatch({ type: 'updateBuilding', id: drag!.id, patch: { tiers } }, `fdrag-${drag!.id}-${drag!.p0.join()}`));
        return;
      }
      if (drag.fixed) return;   // oʻlcham yozib qoʻyildi — sichqoncha endi oʻzgartirmaydi
      if (drag.mode === 'move') {
        r = Math.hypot(dx, dy) < 0.3 ? drag.r0 : drag.r0.map(p => [p[0] + dx, p[1] + dy] as XY);
        // yopishish: qoʻshni bino devoriga / burchagiga (Alt — yopishmasdan)
        const os = others(drag.id, r), sn = alt || r === drag.r0 ? null : snapMove(r, os);
        if (sn?.kind) r = r.map(p => [p[0] + sn.dx, p[1] + sn.dy] as XY);
        this.scene.setSnapMark(sn?.at ?? null, sn?.kind === 'uch' ? 'uch' : 'qirra');
        if (r !== drag.r0) {
          const g = os.length ? Math.min(...os.map(o => ringGap(r!, o))) : Infinity, c: XY = [r.reduce((t, p) => t + p[0], 0) / r.length, Math.min(...r.map(p => p[1])) - 3];   // yozuv bino ostida (janubda) — tutqichlar va asboblar panelini yopmaydi
          this.scene.setDragLabel(c, [tf('siljish ${d} m', { d: n1(Math.hypot(r[0][0] - drag.r0[0][0], r[0][1] - drag.r0[0][1])) }), sn?.kind ? tr('yopishdi') : Number.isFinite(g) && g < 60 ? tf('qoʻshni binogacha ${d} m', { d: n1(g) }) : ''].filter(Boolean).join(' · '), 'past');
        }
      } else {
        let d = Math.round((dx * drag.n[0] + dy * drag.n[1]) * 2) / 2, at: XY | null = null;
        if (!alt) { const raw = dx * drag.n[0] + dy * drag.n[1], sp = snapPush(drag.r0, drag.edge, raw, others(drag.id, drag.r0)); if (sp.at) { d = sp.d; at = sp.at; } }
        this.scene.setSnapMark(at, 'qirra');
        r = d ? pushEdge(drag.r0, drag.edge, d) : drag.r0;
        if (r) { const [m, t] = sizeLabel(drag.r0, r, drag.edge); this.scene.setDragLabel(m, t); }
      }
      if (r) this.run(() => this.store.dispatch({ type: 'updateBuilding', id: drag!.id, patch: { footprint: r!.map(fr.toGeo) } }, `drag-${drag!.id}-${drag!.p0.join()}`));
    };
    c.addEventListener('pointermove', e => {
      if (ushla.yur(e)) return;
      if (box) { Object.assign(box.el.style, { left: `${Math.min(box.x, e.clientX)}px`, top: `${Math.min(box.y, e.clientY)}px`, width: `${Math.abs(e.clientX - box.x)}px`, height: `${Math.abs(e.clientY - box.y)}px` }); return; }
      if (drag) { alt = e.altKey; const p = this.scene.pick(e.clientX, e.clientY); if (p) { pend = p; if (!raf) raf = requestAnimationFrame(applyDrag); } return; }
      if (fdrag) {
        const fh = this.store.doc.settings.floorHeight, fl = Math.max(1, Math.min(60, fdrag.floors0 + Math.round((fdrag.y0 - e.clientY) / fdrag.pxPerM / fh))), fd = fdrag;
        const b = this.store.doc.buildings.find(x => x.id === fd.id); if (b && b.floors !== fl) this.run(() => this.store.dispatch({ type: 'updateBuilding', id: fd.id, patch: { floors: fl, nonRes: Math.min(b.nonRes, fl) } }, fd.key));
        return;
      }
      if (hdrag) {
        const p0 = this.scene.pick(e.clientX, e.clientY); if (!p0) return;
        const hs = hdrag.hs, end = !hs.closed && !hs.points && (hdrag.i === 0 || hdrag.i === hdrag.a0.length - 1), p = hs.street && end ? this.snapStreet(p0, hs.id) : hs.points ? p0 : this.snapPt(p0, true);
        const a = hdrag.a0.map((q, k) => k === hdrag!.i ? p : q);
        hs.apply(a, hdrag.key); return;
      }
      if (!this.tool?.move) { showHud(null); if (this.tugun) { const b = this.el.scene.getBoundingClientRect(); this.tugun.yur(down ? null : e.clientX - b.left, e.clientY - b.top); } return; } const p0 = this.scene.pick(e.clientX, e.clientY); if (p0) { this.tool.move(this.tool.snapTo ? this.snapPt(p0, true) : p0); showHud(this.tool, e.clientX, e.clientY); const hh = this.tool.hint; if (hh !== this.lastHint) { this.lastHint = hh; this.el.hint.textContent = hh; } }
    });
    c.addEventListener('pointerleave', () => this.tugun?.yur(null));
    c.addEventListener('pointerup', e => {
      if (ushla.qoy(e)) { this.scene.setOrbit(true); return; }
      if (e.button === 2) { if (rdown && Math.hypot(e.clientX - rdown.x, e.clientY - rdown.y) < 5) this.ctxMenu(e.clientX, e.clientY); rdown = null; return; }
      if (box) {
        const b0 = box; box = null; b0.el.remove(); this.scene.setOrbit(true); down = null;
        if (Math.hypot(e.clientX - b0.x, e.clientY - b0.y) > 5) {
          const r = this.scene.pickInRect(this.store.doc, b0.x, b0.y, e.clientX, e.clientY);
          this.setMarked([...this.marked.b, ...r.bids, ...(this.sel ? [this.sel] : [])], [...this.marked.c, ...r.cids], this.store.doc, this.marked.r);
          // foydalanuvchi qatlami obyektlari: joriy tanlov qatlamidan, yoʻq boʻlsa — ramkada eng koʻp tushgan qatlamdan
          const ur = this.scene.pickUserInRect(b0.x, b0.y, e.clientX, e.clientY);
          if (ur.length) { const g = ur.find(x => x.layer === this.ulSel.layer) ?? ur.sort((a, b) => b.fids.length - a.fids.length)[0]; this.setUlSel(g.layer, [...(g.layer === this.ulSel.layer ? this.ulSel.fids : []), ...g.fids]); }
        } else {
          if (this.quti?.ochiq && this.quti.qoshil(this.obyektTop(e.clientX, e.clientY))) return;   // obyekt oynasi ochiq: ushlanganlarga qoʻshiladi
          // Shift + bosish — tanlovga qoʻshish / olib tashlash
          const id = this.scene.pickBuilding(e.clientX, e.clientY), cid = id ? null : this.scene.pickAnyContext(e.clientX, e.clientY);
          const tg = <T,>(a: T[], v: T) => a.includes(v) ? a.filter(x => x !== v) : [...a, v];
          const p = id || cid != null ? null : this.scene.pickRoadPoint(e.clientX, e.clientY), rid = p ? this.osmRoadAt(p) : null;
          const uh = id || cid != null ? null : this.scene.pickUserFeature(e.clientX, e.clientY);
          if (id) this.setMarked(tg([...this.marked.b, ...(this.sel && this.sel !== id ? [this.sel] : [])], id), this.marked.c, this.store.doc, this.marked.r);
          else if (cid != null) this.setMarked([...this.marked.b, ...(this.sel ? [this.sel] : [])], tg(this.marked.c, cid), this.store.doc, this.marked.r);
          else if (uh) this.toggleUlSel(uh);
          else if (rid != null) this.setMarked([...this.marked.b, ...(this.sel ? [this.sel] : [])], this.marked.c, this.store.doc, tg(this.marked.r, rid));
        }
        if (this.marked.b.length + this.marked.c.length + this.marked.r.length > 1 && this.sel) { this.sel = null; this.scene.select(null); this.renderAll(); this.setMarked(this.marked.b, this.marked.c, this.store.doc, this.marked.r); }
        return;
      }
      if (drag) {
        // devor surilgan boʻlsa — shu devorga raqam yozib aniq oʻlcham qoʻyish mumkin (boshqa joy bosilguncha yoki Esc)
        const d0 = drag, fr = frame(this.store.doc.origin), b = this.store.doc.buildings.find(x => x.id === d0.id);
        if (d0.mode === 'push' && b) { armed = { id: d0.id, edge: d0.edge, r0: d0.r0 }; this.dragKeys = onDragKey; const [m, t] = sizeLabel(d0.r0, b.footprint.map(fr.toLocal), d0.edge); this.scene.setDragLabel(m, t); }
        else { this.scene.setDragLabel(null); this.dragKeys = null; }
        this.scene.setSnapMark(null);
        drag = null; pend = null; down = null; this.scene.setOrbit(true); return;
      }
      if (hdrag && !hdrag.hs.closed && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 4) {
        // nuqtani bosish (sudramasdan) — tanlanadi; oraliqni bosish — yangi nuqta qoʻshilib tanlanadi (31.10)
        const hd0 = hdrag; if (hd0.a0.length !== hd0.hs.pts.length) hd0.hs.apply(hd0.a0, hd0.key);
        this.selVtx = hd0.i; this.tugId = null; hdrag = null; down = null; this.scene.setOrbit(true); this.scene.setSnapMark(null); this.syncHandles(); this.renderPanel(); return;
      }
      if (hdrag || fdrag) { const pts = !!hdrag?.hs.points; hdrag = null; fdrag = null; down = null; this.scene.setOrbit(true); this.scene.setSnapMark(null); this.syncHandles(); if (pts) this.renderPanel(); return; }
      if (this.mode === 'pipette' && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 5) { down = null; const id = this.scene.pickBuilding(e.clientX, e.clientY); if (id) this.pipette(id); return; }
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) { down = null; return; }
      down = null; this.quti?.yop();
      if (this.tool) { const p0 = this.scene.pick(e.clientX, e.clientY); if (p0) { this.tool.click(this.tool.snapTo ? this.snapPt(p0) : p0, e); if (this.tool) this.el.hint.textContent = this.tool.hint; } return; }
      // 22.12: koʻcha uchi yoki chorraha bosildi — oʻsha joyning kartasi
      if (this.tugun && this.tugunFaol()) { const b = this.el.scene.getBoundingClientRect(), id = this.tugun.topish(e.clientX - b.left, e.clientY - b.top); if (id) { this.tugunOch(id); return; } }
      // foydalanuvchi qatlami obyekti (import qilingan bino, uchastka, chegara) — HAR QADAMDA tanlanadi, rangi oʻzgartiriladi.
      // Loyiha binosi va loyiha koʻchasi ustun (ular ustida boʻlsa — oʻz qadamidagi odatiy tanlov)
      {
        const uh = this.scene.pickBuilding(e.clientX, e.clientY) ? null : this.scene.pickUserFeature(e.clientX, e.clientY);
        const gp = uh ? this.scene.pick(e.clientX, e.clientY) : null;
        if (uh && !(gp && this.streetAt(gp))) {
          if (this.sel) { this.sel = null; this.scene.select(null); this.renderAll(); }
          if (this.marked.b.length || this.marked.c.length || this.marked.r.length) this.setMarked([], []);
          if (this.osmPick) { this.osmPick = null; this.scene.setPreview([]); }
          e.shiftKey ? this.toggleUlSel(uh) : this.setUlSel(uh.layer, [uh.fid]);
          return;
        }
        if (this.ulSel.fids.length) this.setUlSel('', []);
      }
      if (this.step.id === 'parsel') {
        const cid = this.scene.pickContextBuilding(e.clientX, e.clientY);
        // 04.11 (Murad Buildings sinovi, 7-band): daha funksiyasini tanlamoqchi boʻlgan foydalanuvchi bilmasdan zavod binosini «saqlanadi»
        // qilib qoʻymasin — birinchi bosish: daha tanlanadi va bino belgilanadi; shu binoni yana bir bosish — saqlash ↔ buzish
        if (cid != null) {
          if (this.keepArm === cid) { this.keepArm = null; const k = new Set(this.store.doc.keep); k.has(cid) ? k.delete(cid) : k.add(cid); this.run(() => this.store.dispatch({ type: 'setKeep', keep: [...k], at: this.keepAt(), rings: this.keepRings() })); toast(tr(k.has(cid) ? 'Bino saqlanadi' : 'Bino buziladi')); return; }
          this.keepArm = cid;
          toast(tr(this.store.doc.keep.includes(cid) ? 'Bino saqlanadi — buzish uchun shu binoni yana bir marta bosing' : 'Bino buziladi — saqlash uchun shu binoni yana bir marta bosing'));
        } else {
          this.keepArm = null;
          const oc = this.scene.pickAnyContext(e.clientX, e.clientY);
          if (oc != null) { this.setMarked([], [oc]); return; }
        }
        const p = this.scene.pickRoadPoint(e.clientX, e.clientY);
        { const rid = p ? this.osmRoadAt(p) : null; if (rid != null && !(p && this.plan().blocks.some(b => pointIn(p, b.rings)))) { this.setMarked([], [], this.store.doc, [rid]); return; } }
        if (p) { const i = this.blockIndexAt(p) ?? -1, was = this.selBlock; this.selBlock = i >= 0 ? i : null; this.scene.selectBlock(this.selBlock); this.renderPanel(); if (i >= 0 && i === was) this.usePop(e.clientX, e.clientY, i); }   // birinchi bosish — tanlaydi, tanlanganini yana bosish — funksiya oynasi
        return;
      }
      if (this.step.id === 'kocha') {
        const p = this.scene.pickRoadPoint(e.clientX, e.clientY), fr = frame(this.store.doc.origin);
        if (p) {
          const hit = this.streetAt(p);
          if (hit) { this.osmPick = null; this.scene.setPreview([]); this.pickStreet(hit, p); }
          else {
            const adopted = new Set([...this.store.doc.streets.map(x => x.osm), ...(this.store.doc.removedRoads ?? [])]);
            let best: typeof this.osmPick = null, bd = Infinity;
            for (const r of this.ctxRoads()) {
              if (adopted.has(r.id) || /^(footway|path|cycleway|steps|track|bridleway|corridor)$/.test(r.cls)) continue;
              const a = r.pts.map(fr.toLocal);
              for (let i = 1; i < a.length; i++) { const u = a[i - 1], v = a[i], dx = v[0] - u[0], dy = v[1] - u[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / L2)), dd = Math.hypot(u[0] + t * dx - p[0], u[1] + t * dy - p[1]); if (dd <= r.w / 2 + 3 && dd < bd) { bd = dd; best = { id: r.id, cls: r.cls, w: r.w, name: r.name, pts: r.pts, part: r.part, at: p }; } }
            }
            if (best && this.mkSel != null) { this.mkSel = null; this.scene.setRoadFocus(null); this.el.scene.querySelector('#mkTag')?.remove(); }
            this.osmPick = best; this.selVtx = null; this.scene.setPreview(best ? best.pts.map(fr.toLocal) : []);
            this.pickStreet(null);
          }
        }
        return;
      }
      const id = this.scene.pickBuilding(e.clientX, e.clientY);
      // loyiha koʻchasi bosildi — «Koʻchalar» qadamiga oʻtib, shu koʻcha tanlanadi (tutqichlar bilan tahrirlash)
      if (!id) { const p = this.scene.pick(e.clientX, e.clientY), sid = p ? this.streetAt(p) : null; if (sid && !this.locked(STEPS.find(x => x.id === 'kocha')!)) { this.go(STEPS.find(x => x.id === 'kocha')!); this.pickStreet(sid, p ?? undefined); return; } }
      // atrofdagi (OSM) bino — tanlanadi (Delete bilan olib tashlanadi)
      if (!id) { const cid = this.scene.pickAnyContext(e.clientX, e.clientY); if (cid != null) { if (this.sel) { this.sel = null; this.scene.select(null); this.renderAll(); } this.setMarked([], [cid]); return; } }
      // atrofdagi (OSM) yoʻl yoki trotuar — tanlanadi (Delete bilan olib tashlanadi; Shift — tanlovga qoʻshish)
      if (!id) { const p = this.scene.pickRoadPoint(e.clientX, e.clientY), rid = p ? this.osmRoadAt(p) : null; if (rid != null) { if (this.sel) { this.sel = null; this.scene.select(null); this.renderAll(); } this.setMarked(e.shiftKey ? this.marked.b : [], e.shiftKey ? this.marked.c : [], this.store.doc, e.shiftKey ? (this.marked.r.includes(rid) ? this.marked.r.filter(x => x !== rid) : [...this.marked.r, rid]) : [rid]); return; } }
      if (this.marked.b.length || this.marked.c.length || this.marked.r.length) this.setMarked([], []);
      if (id && id === this.sel && this.inspTab === 'qavat') {   // tanlangan binoda qavatni bosish — shu qavat
        const hit = this.scene.pickBuildingHit(e.clientX, e.clientY), b = this.store.doc.buildings.find(x => x.id === id);
        if (hit && b) { const fr = frame(this.store.doc.origin), r = b.footprint.map(fr.toLocal), g = Math.min(...r.map(p => this.scene.H(p[0], p[1]))); this.scene.setSelFloor(floorAt(this.store.doc.settings, b, hit.y - g)); this.renderInspector(); return; }
      }
      this.sel = id; this.scene.select(id);
      if (!id && this.step.id === 'hajm') {
        const p = this.scene.pick(e.clientX, e.clientY);
        if (p) { const i = this.blockIndexAt(p) ?? -1; this.selBlock = i >= 0 ? i : null; this.scene.selectBlock(this.selBlock); }
      }
      if (id && this.step.id === 'fasad') this.lookTarget = 'sel';
      else if (id && ['uchastka', 'kocha', 'yashil'].includes(this.step.id) && !this.locked(HAJM()) && !needsLogin(HAJM().id)) { this.step = HAJM(); this.scene.setPvStep(!this.sahna); this.scene.setPadsOn(false); }
      this.renderAll();
    });
  }

  /** 18.11 (T1): sahna rejimi — taqdimot uchun: qadamlar, panel, koʻrsatkichlar, yozuvlar yashiriladi. Saqlanmaydi: loyiha har doim panellar bilan ochiladi.
   *  07.12 (qobiq 1b, I4 — egasi tasdiqlagan «Taqdimot»): yuqori panel va tanlov ham yashiriladi; chap yuqorida — loyiha nomi va 4 raqam (mono);
   *  pastda markazda bitta guruh: Oldingi · qadam · Keyingi · quyosh (sana, soat) · Uslub · Chiqish (Esc). Quyosh — jonli soyalar bilan. */
  sahna = false;
  private sahnaBar: HTMLElement | null = null;
  private sahnaInfo: HTMLElement | null = null;
  private setSahna(on: boolean): void {
    if (on) this.quti?.yop(); this.sahna = on; this.root.classList.toggle('sahna', on); this.scene.setPvStep(this.step.id === 'hajm' && !on); this.lentaSync(); this.tugunSync();
    const b = this.root.querySelector('#sahnaBtn'); b?.setAttribute('aria-pressed', String(on));
    this.closePop();
    if (on) { this.scene.select(null); this.renderSahnaBar(); }
    else { this.sahnaBar?.remove(); this.sahnaBar = null; this.sahnaInfo?.remove(); this.sahnaInfo = null; this.scene.select(this.sel ?? null); }
    this.applySun(); this.syncStepChip(this.root.classList.contains('rshut'));
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  }
  private static readonly SAHNA_DATES: [string, string][] = [['03-22', '22 mar'], ['04-22', '22 apr'], ['06-22', '22 iyn'], ['09-22', '22 sen'], ['12-22', '22 dek']];
  private renderSahnaBar(): void {
    if (!this.sahna) return;
    const i = STEPS.findIndex(x => x.id === this.step.id), prev = STEPS[i - 1], next = STEPS[i + 1];
    const hhmm = (t: number) => `${String(Math.floor(t)).padStart(2, '0')}:${String(Math.round(t % 1 * 60)).padStart(2, '0')}`;
    const D = Editor.SAHNA_DATES, di = Math.max(0, D.findIndex(x => x[0] === this.sunDate));
    const tl = h('span', { class: 'mono sb-t' }, hhmm(this.sunTime));
    const dateB = h('button', { type: 'button', class: 'btn btn-sm mono', id: 'sbDate', title: tr('Sana'), onclick: () => { this.sunDate = D[(di + 1) % D.length][0]; this.applySun(); this.renderSahnaBar(); } }, tr(D[di][1]));
    const sun = range({ min: 5, max: 20, step: 0.25, value: this.sunTime, id: 'sbSun', 'aria-label': tr('Vaqt'), oninput: v => { this.sunTime = v; this.applySun(); tl.textContent = hhmm(v); } });
    const sty = this.popBtn('sahnaStyle', tr('Uslub'), () => this.stylePop(), 'up');
    const bar = h('div', { class: 'sahna-bar glassbar', role: 'toolbar', 'aria-label': tr('Sahna rejimi') },
      h('button', { class: 'ib sm', disabled: !prev, title: tr('Oldingi'), 'aria-label': tr('Oldingi'), onclick: () => { if (prev) { this.go(prev); this.renderSahnaBar(); } } }, svgIcon(IC.back)),
      h('span', { class: 'sb-step' }, `${i + 1}. ${tr(this.step.title)}`),
      h('button', { class: 'ib sm', disabled: !next, title: tr('Keyingi'), 'aria-label': tr('Keyingi'), onclick: () => { if (next) { this.go(next); this.renderSahnaBar(); } } }, svgIcon(IC.next)),
      h('span', { class: 'sb-sep' }),
      h('span', { class: 'sb-sun' }, svgIcon(ICON.sun), dateB, sun, tl),
      h('span', { class: 'sb-sep' }),
      sty,
      h('button', { class: 'btn btn-sm', id: 'sahnaExit', onclick: () => this.setSahna(false) }, tr('Sahna rejimidan chiqish (Esc)')));
    if (this.sahnaBar) this.sahnaBar.replaceWith(bar); else this.el.stage.append(bar);
    this.sahnaBar = bar;
    // chap yuqorida: loyiha nomi va 4 asosiy raqam (holat chizigʻidagilar bilan bir xil manba)
    const d = this.last?.d, num = (v: string, k: string) => h('span', {}, h('b', {}, v), ' ', tr(k));
    const umn = this.last ? abroadRules(this.last.results.filter(r => r.id === 'umn-66'), this.normSet(), this.store.doc.settings.normOn)[0] : undefined;
    const info = h('div', { class: 'sahna-info', id: 'sahnaInfo', 'aria-label': tr('Asosiy koʻrsatkichlar') },
      h('b', { class: 'si-name' }, this.store.doc.name),
      h('div', { class: 'si-nums mono' },
        num(d?.siteHa ? fmt(d.siteHa, 2) : '—', 'ga'), num(d?.gfa ? fmt(d.gfa) : '—', 'GFA, m²'),
        num(umn?.value ? fmt(umn.value, 2) : '—', 'UMN'), num(d?.population ? fmt(d.population) : '—', 'Aholi')));
    if (this.sahnaInfo) this.sahnaInfo.replaceWith(info); else this.el.stage.append(info);
    this.sahnaInfo = info;
  }

  private bindKeys(): void {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.gx')) return;
      if (this.world.open) { if (e.key === 'Escape' && !(e.target as HTMLElement)?.matches?.('input,textarea')) { e.preventDefault(); this.closeWorld(); } return; }   // Varaqlar / Chizmadon oynasi ochiq — oʻz klaviaturasi bor
      const typing = (e.target as HTMLElement)?.matches?.('input,textarea,select');
      if (!typing && this.dragKeys?.(e)) { e.preventDefault(); return; }
      // oʻlcham yozilayotgan boʻlsa Esc faqat yozuvni oʻchiradi, asbob qoladi
      const hadBuf = !!(this.tool as { buf?: string } | null)?.buf;
      if (!typing && this.tool?.key?.(e)) { e.preventDefault(); showHud(this.tool); if (this.tool) this.el.hint.textContent = this.tool.hint; if (e.key === 'Escape' && !hadBuf) this.setTool(null); return; }
      if (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) { e.preventDefault(); this.buyruqToggle(); return; }
      if (typing) return;
      if (this.quti?.tugma(e)) { e.preventDefault(); return; }
      if (this.buyruq?.korinmoqda && (e.key === 'Delete' || e.key === 'Backspace')) return;   // taklif koʻrinib turganda joriy reja oʻchirilmaydi
      if (this.sahna && e.key === 'Escape') { e.preventDefault(); this.setSahna(false); return; }
      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'p' && !this.tool) { e.preventDefault(); this.setSahna(!this.sahna); return; }
      if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey && !(document.activeElement && document.activeElement !== document.body && this.root.contains(document.activeElement) && document.activeElement.closest('.panel,.pop,.drawer'))) { e.preventDefault(); this.togglePanel(!this.panelOpen); return; }
      const z = e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey);
      if (z && !e.shiftKey) { e.preventDefault(); this.lenta?.hozir(); this.store.undo(); }
      else if ((z && e.shiftKey) || (e.key.toLowerCase() === 'y' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); this.store.redo(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && (this.marked.b.length || this.marked.c.length || this.marked.r.length)) { e.preventDefault(); this.deleteMarked(); }
      else if (e.key === 'Escape' && this.sframe && !document.querySelector('.gx')) this.endFrame();
      else if (e.key === 'Escape' && this.kartaHol()) { e.preventDefault(); this.tugunYop(); }   // 22.12: avval karta, keyin (pastda) koʻcha tanlovi
      else if (e.key === 'Escape' && (this.marked.b.length || this.marked.c.length || this.marked.r.length)) this.setMarked([], []);
      else if (e.key === 'Escape' && this.ulSel.fids.length) this.setUlSel('', []);
      else if ((e.key === 'Delete' || e.key === 'Backspace') && this.step.id === 'kocha' && this.selVtx != null && (this.selStreet || this.osmPick)) { e.preventDefault(); this.vtxApply('del'); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && this.step.id === 'kocha' && this.tugId) { e.preventDefault(); this.tugunTanla(''); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && this.step.id === 'kocha' && this.osmPick) { e.preventDefault(); this.removeOsmRoad(this.osmPick.id); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && this.step.id === 'kocha' && this.selStreet) { e.preventDefault(); this.store.dispatch({ type: 'removeStreet', id: this.selStreet }); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel) { e.preventDefault(); this.store.dispatch({ type: 'removeBuilding', id: this.sel }); }
      else if (e.key === 'Escape' && this.mkSel != null && !this.tool) this.mkPick(null);   // 11.12: koʻcha pardasini yopish
      else if (!typing && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && this.mkSel != null && this.step.id === 'kocha') { e.preventDefault(); const rows = this.mkRows(), i = rows.findIndex(r => r.key === this.mkSel), j = i + (e.key === 'ArrowDown' ? 1 : -1); if (rows[j]) this.mkPick(rows[j].key); }
      else if (e.key === 'Escape' && this.selLimit && !this.tool) this.pickLimit(null);   // 09.12: qorongʻu pardani yopish
      else if (e.key === 'Escape' && this.sel) { this.sel = null; this.scene.select(null); this.renderAll(); }
      else if (!typing && !e.ctrlKey && !e.metaKey && ['v', 'h', 'm', 's', 'i'].includes(e.key.toLowerCase())) { this.setMode(({ v: 'select', h: 'hand', m: 'measure', s: 'section', i: 'pipette' } as Record<string, ToolMode>)[e.key.toLowerCase()]); }
      else if (!typing && e.key.toLowerCase() === 'f' && this.sel) this.scene.frameBuilding(this.store.doc, this.sel);
      else if (e.key === 'Escape' && this.mode !== 'select') this.setMode('select');
      else if (e.key === 'Escape' && this.step.id === 'kocha' && this.selStreet) this.pickStreet(null);
      else if ((e.key === 'PageUp' || e.key === 'PageDown') && this.sel) {
        const b = this.store.doc.buildings.find(x => x.id === this.sel); if (!b) return; e.preventDefault();
        this.inspTab = 'qavat'; const f = (this.scene.selFloor ?? b.floors) + (e.key === 'PageUp' ? 1 : -1);
        this.scene.setSelFloor(Math.max(1, Math.min(b.floors, f))); this.renderInspector();
      }
    };
    window.addEventListener('keydown', onKey);
    const onShift = (e: KeyboardEvent) => { this.shiftDown = e.shiftKey; };
    window.addEventListener('keydown', onShift); window.addEventListener('keyup', onShift);
    this.off.push(() => window.removeEventListener('keydown', onShift), () => window.removeEventListener('keyup', onShift));
    const onUnload = () => { this.saver.flush(); void this.cloud.flush().catch(() => {}); };
    window.addEventListener('pagehide', onUnload);
    this.off.push(() => window.removeEventListener('keydown', onKey), () => window.removeEventListener('pagehide', onUnload));
  }
}

const dist = (a: LngLat, b: LngLat) => { const f = frame(a).toLocal(b); return Math.hypot(f[0], f[1]); };
const safe = (s: string) => s.replace(/[^\p{L}\p{N}_ -]+/gu, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'loyiha';
