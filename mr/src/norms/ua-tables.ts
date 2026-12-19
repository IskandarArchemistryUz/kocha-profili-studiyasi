/**
 * Ukraina qurilish meʼyorlari (ДБН) jadvallari — mahalliy matn fayllaridan (ua-dbn-txt) soʻzma-soʻz koʻchirilgan.
 * Hech bir qiymat xotiradan yoki internetdan olinmagan. PDF dan chiqarilgan matnda ustunlar tekislanib qolgan
 * yoki satr siljigan kataklar `null` qilib qoʻyilgan va sababi `UNSURE` roʻyxatida koʻrsatilgan.
 *
 * Manbalar (UTF-8 matn fayllari):
 *  1. ДБН В.2.3-5:2018 (Зміна № 1) — табл. 5.1 (koʻcha va yoʻl toifalari parametrlari);
 *  2. ДБН Б.2.2-12:2019 (Зміна № 1) — табл. 8.2 (koʻkalamzorlashtirishning eng kam ulushi, %);
 *  3. ДБН Б.1.1-14:2021 — табл. 5.1, 6.1, 7.1 (kompleks reja, bosh reja, DPT grafik materiallari masshtablari);
 *  4. ДБН А.2.2-3:2014 (Зміни № 1–2) — додаток Г, п. Г.2 (eskiz loyihasi — ЕП chizmalari masshtablari).
 */

/** Har bir qator manbasi: hujjat kodi, band/jadval, matn fayli nomi va qator boshlangan 1-indeksli satr raqami */
export interface UaTableSrc {
  readonly doc: string;
  readonly clause: string;
  readonly file: string;
  readonly line: number;
}

/** PDF tekislanishi sababli aniq ustunga bogʻlab boʻlmagan katak yozuvi */
export interface UaUnsureCell {
  readonly table: string;
  readonly rowId: string;
  readonly field: string;
  readonly rawLines: readonly string[];
  readonly reason: string;
  readonly src: UaTableSrc;
}

// ---------------------------------------------------------------------------
// Manba fayllari va hujjat kodlari
// ---------------------------------------------------------------------------

const FILE_STREETS = 'UA_DBN_V.2.3-5_Vulytsi_dorogy_naselenykh_punktiv_2018_aktualizovanyy.txt';
const DOC_STREETS = 'ДБН В.2.3-5:2018';

const FILE_GREEN = 'UA_DBN_B.2.2-12_Planuvannya_zabudova_terytoriy_2019_aktualizovanyy_Zm1.txt';
const DOC_GREEN = 'ДБН Б.2.2-12:2019';

const FILE_SCALES = 'UA_DBN_B.1.1-14_Mistobud_dokumentatsiya_mistsevyy_2021_osnovnyy.txt';
const DOC_SCALES = 'ДБН Б.1.1-14:2021';

const FILE_EP = 'UA_DBN_A.2.2-3_Sklad_proektnoi_dokumentatsii_2014_aktualizovanyy_Zm1-2.txt';
const DOC_EP = 'ДБН А.2.2-3:2014';

const mkSrc = (doc: string, clause: string, file: string, line: number): UaTableSrc => ({ doc, clause, file, line });

// ---------------------------------------------------------------------------
// 1. ДБН В.2.3-5:2018, табл. 5.1 — koʻcha va yoʻllarning asosiy elementlari
// ---------------------------------------------------------------------------

/** Aholi punkti guruhlari (табл. 5.1 birinchi ustun boʻlimlari) */
export type UaStreetSettlementGroupId = 'najkrupnishi-krupni' | 'velyki' | 'seredni-mali' | 'usi-grupy';

/** Табл. 5.1 izohlari va qiymatni oʻzgartiruvchi 5.1.2-band */
export type UaStreetFootnoteId = 'star-tech' | 'note-1' | 'note-2' | 'note-3' | 'clause-5.1.2';

export interface UaStreetFootnote {
  readonly id: UaStreetFootnoteId;
  readonly marker: string;
  readonly text: string;
  readonly src: UaTableSrc;
}

/** Табл. 5.1 izohlari (qiymat va qoʻllanish shartini oʻzgartiruvchi izohlar saqlangan) */
export const UA_STREET_FOOTNOTES: readonly UaStreetFootnote[] = [
  {
    id: 'star-tech',
    marker: '*',
    text: 'Технічний тротуар.',
    src: mkSrc(DOC_STREETS, 'табл. 5.1, примітка *', FILE_STREETS, 1011),
  },
  {
    id: 'note-1',
    marker: 'Примітка 1',
    text: 'В умовах горбистої та гірської місцевості або стислих умовах історичної та/або існуючої забудови допускається приймати параметри виходячи з реальних умов з обов’язковим проектуванням відповідних заходів із забезпечення дорожньої безпеки та облаштуванням даних ділянок відповідними технічними засобами організації руху.',
    src: mkSrc(DOC_STREETS, 'табл. 5.1, примітка 1', FILE_STREETS, 1012),
  },
  {
    id: 'note-2',
    marker: 'Примітка 2',
    text: 'В стислих умовах під час капітального ремонту ширину пішохідної зони тротуару можна зменшувати до 1,00 м.',
    src: mkSrc(DOC_STREETS, 'табл. 5.1, примітка 2', FILE_STREETS, 1023),
  },
  {
    id: 'note-3',
    marker: 'Примітка 3',
    text: 'Для магістральних доріг, магістральних та житлових вулиць зазначена кількість смуг руху може бути застосована і для організації дорожнього руху в одному напрямку.',
    src: mkSrc(DOC_STREETS, 'табл. 5.1, примітка 3', FILE_STREETS, 1025),
  },
  {
    id: 'clause-5.1.2',
    marker: 'п. 5.1.2',
    text: 'Під час капітального ремонту магістральних вулиць загальноміського значення регульованого руху у найкрупніших та крупних містах на ділянках з існуючою забудовою, за відповідного обґрунтування, допускається зменшувати кількість смуг руху до двох (в обох чи в одному напрямку).',
    src: mkSrc(DOC_STREETS, 'п. 5.1.2', FILE_STREETS, 1031),
  },
];

export interface UaStreetRow {
  readonly id: string;
  /** Hujjatdagi asl ukraincha nom */
  readonly name: string;
  readonly settlementGroupId: UaStreetSettlementGroupId;
  /** Aholi punkti guruhi nomi (matndagi asl yozilish) */
  readonly settlementGroup: string;
  /** Koʻcha toifasi boʻlimi (Магістральні дороги / Магістральні вулиці / Вулиці та дороги місцевого значення) */
  readonly streetClass: string;
  /** Розрахункова швидкість руху, км/год (jadvalda «–» boʻlsa null) */
  readonly speedKmh: number | null;
  /** Ширина смуги руху, м */
  readonly laneWidthM: number | null;
  /** Кількість смуг руху в обох напрямках, шт. (jadvalda «–» boʻlsa null) */
  readonly lanes: readonly number[] | null;
  /** Найбільший поздовжній похил, ‰ (jadvalda «–» boʻlsa null) */
  readonly maxGradePermille: number | null;
  /** Мінімальна ширина пішохідної зони тротуару, м (jadvalda «–» boʻlsa null) */
  readonly minSidewalkM: number | null;
  /** `* Технічний тротуар.` belgisi bor-yoʻqligi */
  readonly sidewalkTechnical: boolean;
  /** Примітка 2 boʻyicha kapital taʼmir vaqtida siqiq sharoitda ruxsat etiladigan eng kam trotuar kengligi, m */
  readonly minSidewalkRepairM: number | null;
  /** Примітка 3 boʻyicha koʻrsatilgan qatorlar soni bir tomonlama harakatga ham tatbiq etilishi */
  readonly oneWayLanesAllowed: boolean;
  /** п. 5.1.2 boʻyicha kapital taʼmirda ruxsat etiladigan eng kam qatorlar soni (boʻlmasa null) */
  readonly minLanesRepair: number | null;
  /** Tegishli izohlar identifikatorlari */
  readonly footnotes: readonly UaStreetFootnoteId[];
  readonly src: UaTableSrc;
}

const GRP_NAJKRUPNISHI = 'Найкрупніші, крупні міста';
const GRP_VELYKI = 'Великі міста';
const GRP_SEREDNI_MALI = 'Середні та малі міста';
// Manba matnida (972-satr) «сільськіх» deb yozilgan — asl matn saqlangan
const GRP_USI = 'Усі групи міських та сільськіх населених пунктів';

const CLS_MAG_DOROGY = 'Магістральні дороги';
const CLS_MAG_VULYTSI = 'Магістральні вулиці';
const CLS_LOCAL = 'Вулиці та дороги місцевого значення';

/** ДБН В.2.3-5:2018 (Зміна № 1), табл. 5.1 — koʻcha va yoʻl toifalari parametrlari */
export const UA_STREETS_51: readonly UaStreetRow[] = [
  {
    id: 'najkrupnishi-mag-doroga-bezpererv',
    name: 'Безперервного руху',
    settlementGroupId: 'najkrupnishi-krupni',
    settlementGroup: GRP_NAJKRUPNISHI,
    streetClass: CLS_MAG_DOROGY,
    speedKmh: 100,
    laneWidthM: 3.75,
    lanes: [4, 6, 8],
    maxGradePermille: 40,
    minSidewalkM: 1.0,
    sidewalkTechnical: true,
    minSidewalkRepairM: null,
    oneWayLanesAllowed: true,
    minLanesRepair: null,
    footnotes: ['star-tech', 'note-1', 'note-3'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 907),
  },
  {
    id: 'najkrupnishi-mag-doroga-regul',
    name: 'Регульованого руху',
    settlementGroupId: 'najkrupnishi-krupni',
    settlementGroup: GRP_NAJKRUPNISHI,
    streetClass: CLS_MAG_DOROGY,
    speedKmh: 60,
    laneWidthM: 3.75,
    lanes: [4, 6, 8],
    maxGradePermille: 60,
    minSidewalkM: 1.0,
    sidewalkTechnical: true,
    minSidewalkRepairM: null,
    oneWayLanesAllowed: true,
    minLanesRepair: null,
    footnotes: ['star-tech', 'note-1', 'note-3'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 913),
  },
  {
    id: 'najkrupnishi-mag-vulytsya-zagalnomiska-bezpererv',
    name: 'Загальноміського значення безперервного руху',
    settlementGroupId: 'najkrupnishi-krupni',
    settlementGroup: GRP_NAJKRUPNISHI,
    streetClass: CLS_MAG_VULYTSI,
    speedKmh: 80,
    laneWidthM: 3.5,
    lanes: [4, 6, 8],
    maxGradePermille: 50,
    minSidewalkM: 3.0,
    sidewalkTechnical: false,
    minSidewalkRepairM: 1.0,
    oneWayLanesAllowed: true,
    minLanesRepair: null,
    footnotes: ['note-1', 'note-2', 'note-3'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 920),
  },
  {
    id: 'najkrupnishi-mag-vulytsya-zagalnomiska-regul',
    name: 'Загальноміського значення регульованого руху',
    settlementGroupId: 'najkrupnishi-krupni',
    settlementGroup: GRP_NAJKRUPNISHI,
    streetClass: CLS_MAG_VULYTSI,
    speedKmh: 60,
    laneWidthM: 3.0,
    lanes: [4, 6, 8],
    maxGradePermille: 60,
    minSidewalkM: 3.0,
    sidewalkTechnical: false,
    minSidewalkRepairM: 1.0,
    oneWayLanesAllowed: true,
    minLanesRepair: 2,
    footnotes: ['note-1', 'note-2', 'note-3', 'clause-5.1.2'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 927),
  },
  {
    id: 'najkrupnishi-mag-vulytsya-rayonna',
    name: 'Районного значення',
    settlementGroupId: 'najkrupnishi-krupni',
    settlementGroup: GRP_NAJKRUPNISHI,
    streetClass: CLS_MAG_VULYTSI,
    speedKmh: 60,
    laneWidthM: 3.0,
    lanes: [2, 4, 6],
    maxGradePermille: 60,
    minSidewalkM: 2.25,
    sidewalkTechnical: false,
    minSidewalkRepairM: 1.0,
    oneWayLanesAllowed: true,
    minLanesRepair: null,
    footnotes: ['note-1', 'note-2', 'note-3'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 934),
  },
  {
    id: 'velyki-mag-vulytsya-zagalnomiska-regul',
    name: 'Загальноміського значення регульованого руху',
    settlementGroupId: 'velyki',
    settlementGroup: GRP_VELYKI,
    streetClass: CLS_MAG_VULYTSI,
    speedKmh: 60,
    laneWidthM: 3.0,
    lanes: [2, 4, 6],
    maxGradePermille: 60,
    minSidewalkM: 3.0,
    sidewalkTechnical: false,
    minSidewalkRepairM: 1.0,
    oneWayLanesAllowed: true,
    minLanesRepair: null,
    footnotes: ['note-1', 'note-2', 'note-3'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 942),
  },
  {
    id: 'velyki-mag-vulytsya-rayonna',
    name: 'Районного значення',
    settlementGroupId: 'velyki',
    settlementGroup: GRP_VELYKI,
    streetClass: CLS_MAG_VULYTSI,
    speedKmh: 60,
    laneWidthM: 3.0,
    lanes: [2, 4],
    maxGradePermille: 60,
    minSidewalkM: 2.25,
    sidewalkTechnical: false,
    minSidewalkRepairM: 1.0,
    oneWayLanesAllowed: true,
    minLanesRepair: null,
    footnotes: ['note-1', 'note-2', 'note-3'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 949),
  },
  {
    id: 'seredni-mali-mag-vulytsya-zagalnomiska-regul',
    name: 'Загальноміського значення регульованого руху',
    settlementGroupId: 'seredni-mali',
    settlementGroup: GRP_SEREDNI_MALI,
    streetClass: CLS_MAG_VULYTSI,
    speedKmh: 60,
    laneWidthM: 3.0,
    lanes: [2, 4],
    maxGradePermille: 60,
    minSidewalkM: 2.25,
    sidewalkTechnical: false,
    minSidewalkRepairM: 1.0,
    oneWayLanesAllowed: true,
    minLanesRepair: null,
    footnotes: ['note-1', 'note-2', 'note-3'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 958),
  },
  {
    id: 'seredni-mali-mag-vulytsya-rayonna',
    name: 'Районного значення',
    settlementGroupId: 'seredni-mali',
    settlementGroup: GRP_SEREDNI_MALI,
    streetClass: CLS_MAG_VULYTSI,
    speedKmh: 60,
    laneWidthM: 3.0,
    lanes: [2, 4],
    maxGradePermille: 60,
    minSidewalkM: 1.5,
    sidewalkTechnical: false,
    minSidewalkRepairM: 1.0,
    oneWayLanesAllowed: true,
    minLanesRepair: null,
    footnotes: ['note-1', 'note-2', 'note-3'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 965),
  },
  {
    id: 'local-zhytlova',
    name: 'Житлові вулиці',
    settlementGroupId: 'usi-grupy',
    settlementGroup: GRP_USI,
    streetClass: CLS_LOCAL,
    speedKmh: 50,
    laneWidthM: 3.0,
    lanes: [2, 4],
    maxGradePermille: 70,
    minSidewalkM: 1.5,
    sidewalkTechnical: false,
    minSidewalkRepairM: 1.0,
    oneWayLanesAllowed: true,
    minLanesRepair: null,
    footnotes: ['note-1', 'note-2', 'note-3'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 975),
  },
  {
    id: 'local-promyslova',
    name: 'Дороги в науково-виробничих, промислових і комунально-складських зонах',
    settlementGroupId: 'usi-grupy',
    settlementGroup: GRP_USI,
    streetClass: CLS_LOCAL,
    speedKmh: 50,
    laneWidthM: 3.0,
    lanes: [2],
    maxGradePermille: 60,
    minSidewalkM: 1.5,
    sidewalkTechnical: false,
    minSidewalkRepairM: 1.0,
    oneWayLanesAllowed: false,
    minLanesRepair: null,
    footnotes: ['note-1', 'note-2'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 981),
  },
  {
    id: 'local-proizd-parkova-2lane',
    name: 'Проїзди, паркові дороги',
    settlementGroupId: 'usi-grupy',
    settlementGroup: GRP_USI,
    streetClass: CLS_LOCAL,
    speedKmh: 30,
    laneWidthM: 3.0,
    lanes: [2],
    maxGradePermille: 80,
    minSidewalkM: 1.5,
    sidewalkTechnical: false,
    minSidewalkRepairM: 1.0,
    oneWayLanesAllowed: false,
    minLanesRepair: null,
    footnotes: ['note-1', 'note-2'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 988),
  },
  {
    id: 'local-proizd-parkova-1lane',
    name: 'Проїзди, паркові дороги',
    settlementGroupId: 'usi-grupy',
    settlementGroup: GRP_USI,
    streetClass: CLS_LOCAL,
    speedKmh: 30,
    laneWidthM: 4.0,
    lanes: [1],
    maxGradePermille: 80,
    minSidewalkM: 1.5,
    sidewalkTechnical: false,
    minSidewalkRepairM: 1.0,
    oneWayLanesAllowed: false,
    minLanesRepair: null,
    footnotes: ['note-1', 'note-2'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 994),
  },
  {
    id: 'local-gospodarska',
    name: 'Дороги господарського призначення',
    settlementGroupId: 'usi-grupy',
    settlementGroup: GRP_USI,
    streetClass: CLS_LOCAL,
    speedKmh: 30,
    laneWidthM: 4.5,
    lanes: [1],
    maxGradePermille: 80,
    minSidewalkM: null,
    sidewalkTechnical: false,
    minSidewalkRepairM: null,
    oneWayLanesAllowed: false,
    minLanesRepair: null,
    footnotes: ['note-1'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 999),
  },
  {
    id: 'local-pishokhidna',
    name: 'Пішохідні доріжки',
    settlementGroupId: 'usi-grupy',
    settlementGroup: GRP_USI,
    streetClass: CLS_LOCAL,
    speedKmh: null,
    laneWidthM: 1.8,
    lanes: null,
    maxGradePermille: null,
    minSidewalkM: null,
    sidewalkTechnical: false,
    minSidewalkRepairM: null,
    oneWayLanesAllowed: false,
    minLanesRepair: null,
    footnotes: ['note-1'],
    src: mkSrc(DOC_STREETS, 'табл. 5.1', FILE_STREETS, 1005),
  },
];

// ---------------------------------------------------------------------------
// 2. ДБН Б.2.2-12:2019 (Зміна № 1), табл. 8.2 — koʻkalamzorlashtirish ulushi
// ---------------------------------------------------------------------------

export interface UaGreenRow {
  readonly id: string;
  /** Hujjatdagi asl ukraincha nom */
  readonly name: string;
  /** Jadval boʻlimi (1 — загального користування, 2 — обмеженого користування) */
  readonly group: string;
  /** Ichki sarlavha (Багатофункціональні парки / Спеціалізовані парки / Земельні ділянки), boʻlmasa null */
  readonly subgroup: string | null;
  /** Рівень озеленення, не менше ніж % */
  readonly minGreenPct: number;
  readonly src: UaTableSrc;
}

/** п. 8.2.2 qoʻshimcha talabi: IES, qozonxona va 1-sinf zararli korxonalari bor shaharlarda ≥ 15 % ga oshiriladi */
export const UA_GREEN_CLAUSE_822_NOTE = {
  id: 'clause-8.2.2-industrial-bonus',
  increaseMinPct: 15,
  text: 'У містах, де розміщені ТЕЦ, котельні та підприємства 1-го класу санітарної шкідливості рівень озеленення території слід збільшувати не менше ніж на 15 %.',
  src: mkSrc(DOC_GREEN, 'п. 8.2.2', FILE_GREEN, 3758),
} as const;

const GRN_GRP_1 = '1. Озеленені території загального користування';
const GRN_GRP_2 = '2. Озеленені території обмеженого користування';
const GRN_SUB_MULTI = 'Багатофункціональні парки';
const GRN_SUB_SPEC = 'Спеціалізовані парки';
const GRN_SUB_PLOTS = 'Земельні ділянки';

/** ДБН Б.2.2-12:2019 (Зміна № 1), табл. 8.2 — hudud turlari boʻyicha eng kam koʻkalamzorlashtirish foizi */
export const UA_GREEN_82: readonly UaGreenRow[] = [
  {
    id: 'park-miskyy',
    name: 'Міські',
    group: GRN_GRP_1,
    subgroup: GRN_SUB_MULTI,
    minGreenPct: 65,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3771),
  },
  {
    id: 'park-rayonnyy',
    name: 'Районні',
    group: GRN_GRP_1,
    subgroup: GRN_SUB_MULTI,
    minGreenPct: 60,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3773),
  },
  {
    id: 'sady-skvery',
    name: 'Сади, сквери',
    group: GRN_GRP_1,
    subgroup: null,
    minGreenPct: 75,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3775),
  },
  {
    id: 'bulvary',
    name: 'Бульвари',
    group: GRN_GRP_1,
    subgroup: null,
    minGreenPct: 60,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3777),
  },
  {
    id: 'miski-lisoparky',
    name: 'Міські лісопарки',
    group: GRN_GRP_1,
    subgroup: null,
    minGreenPct: 80,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3779),
  },
  {
    id: 'spec-park-dytyachi',
    name: 'Дитячі',
    group: GRN_GRP_1,
    subgroup: GRN_SUB_SPEC,
    minGreenPct: 40,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3782),
  },
  {
    id: 'spec-park-sportyvni',
    name: 'Спортивні',
    group: GRN_GRP_1,
    subgroup: GRN_SUB_SPEC,
    minGreenPct: 15,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3784),
  },
  {
    id: 'spec-park-memorialni',
    name: 'Меморіальні',
    group: GRN_GRP_1,
    subgroup: GRN_SUB_SPEC,
    minGreenPct: 30,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3786),
  },
  {
    id: 'spec-park-zoologichni',
    name: 'Зоологічні',
    group: GRN_GRP_1,
    subgroup: GRN_SUB_SPEC,
    minGreenPct: 40,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3788),
  },
  {
    id: 'spec-park-botanichni',
    name: 'Ботанічні',
    group: GRN_GRP_1,
    subgroup: GRN_SUB_SPEC,
    minGreenPct: 55,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3790),
  },
  {
    id: 'spec-park-vystavkovi',
    name: 'Виставкові',
    group: GRN_GRP_1,
    subgroup: GRN_SUB_SPEC,
    minGreenPct: 50,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3792),
  },
  {
    id: 'spec-park-muzei-arkhitektury',
    name: 'Музеї архітектури та побуту',
    group: GRN_GRP_1,
    subgroup: GRN_SUB_SPEC,
    minGreenPct: 60,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3794),
  },
  {
    id: 'spec-park-atraktsiony',
    name: 'Атракціони, парки архітектурних мініатюр',
    group: GRN_GRP_1,
    subgroup: GRN_SUB_SPEC,
    minGreenPct: 45,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3796),
  },
  {
    id: 'golf-polya',
    name: 'Гольф-поля',
    group: GRN_GRP_1,
    subgroup: GRN_SUB_SPEC,
    minGreenPct: 75,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3804),
  },
  {
    id: 'zhytlova-gromadska-zabudova',
    name: 'Території житлової та громадської забудови (житловий мікрорайон, житловий район)',
    group: GRN_GRP_2,
    subgroup: null,
    minGreenPct: 25,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3807),
  },
  {
    id: 'dilyanka-doshkilna-osvita',
    name: 'Закладів дошкільної освіти',
    group: GRN_GRP_2,
    subgroup: GRN_SUB_PLOTS,
    minGreenPct: 45,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3812),
  },
  {
    id: 'dilyanka-insha-osvita',
    name: 'Інших закладів освіти',
    group: GRN_GRP_2,
    subgroup: GRN_SUB_PLOTS,
    minGreenPct: 50,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3815),
  },
  {
    id: 'dilyanka-kulturno-dozvilna',
    name: 'Культурно-дозвільних закладів',
    group: GRN_GRP_2,
    subgroup: GRN_SUB_PLOTS,
    minGreenPct: 40,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3817),
  },
  {
    id: 'dilyanka-sportyvna',
    name: 'Спортивних, фізкультурно-оздоровчих споруд, фізкультурних майданчиків',
    group: GRN_GRP_2,
    subgroup: GRN_SUB_PLOTS,
    minGreenPct: 30,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3819),
  },
  {
    id: 'dilyanka-okhorona-zdorovya',
    name: 'Закладів охорони здоров’я',
    group: GRN_GRP_2,
    subgroup: GRN_SUB_PLOTS,
    minGreenPct: 55,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3822),
  },
  {
    id: 'dilyanka-kurortno-rekreatsiyna',
    name: 'Курортно-рекреаційних закладів (номенклатура за додатком Д)',
    group: GRN_GRP_2,
    subgroup: GRN_SUB_PLOTS,
    minGreenPct: 60,
    src: mkSrc(DOC_GREEN, 'табл. 8.2', FILE_GREEN, 3824),
  },
];

// ---------------------------------------------------------------------------
// 3 & 4. Chizmalar masshtablari: ДБН Б.1.1-14:2021 (5.1, 6.1, 7.1) va ДБН А.2.2-3:2014 (Г.2)
// ---------------------------------------------------------------------------

/** Hujjat turi */
export type UaScaleDocType = 'complex-plan' | 'general-plan' | 'dpt' | 'ep';

/** Aholi punkti / hududiy jamoa toifasi */
export type UaScaleSettlement =
  | 'community-gt-50km2'
  | 'community-lt-50km2'
  | 'urban-ge-250k'
  | 'urban-50k-250k'
  | 'urban-lt-50k'
  | 'urban'
  | 'rural'
  | 'any';

/** Grafik materiallar qismi */
export type UaScalePart = 'mistobudivna' | 'zemlevporyadna' | 'osnovni-kreslennya';

/** Masshtab katagi qiymati; aniq bogʻlab boʻlmagan kataklar uchun satrda `null` qoʻyiladi */
export interface UaScaleCell {
  /** Ruxsat etilgan masshtab maxrajlari (masalan 1:5000 → 5000) */
  readonly scales: readonly number[];
  /** Ixtiyoriy masshtabga ruxsat etilishi */
  readonly arbitrary?: boolean;
  /** Boshqa meʼyoriy hujjatga havola (fuqaro muhofazasi sxemalari) */
  readonly ref?: string;
  /** Hujjatdagi asl ifoda */
  readonly raw: string;
}

export interface UaScaleRow {
  readonly id: string;
  readonly docType: UaScaleDocType;
  readonly part: UaScalePart;
  /** Hujjatdagi asl ukraincha varaq nomi */
  readonly name: string;
  /** Aholi punkti / hudud toifalari kesimidagi ruxsat etilgan masshtablar; ishonchsiz katak — null */
  readonly bySettlement: Readonly<Partial<Record<UaScaleSettlement, UaScaleCell | null>>>;
  readonly src: UaTableSrc;
}

export interface UaScaleMatch {
  readonly id: string;
  readonly docType: UaScaleDocType;
  readonly part: UaScalePart;
  readonly name: string;
  readonly settlement: UaScaleSettlement;
  /** Masshtab katagi; PDF tekislanishi sababli noaniq boʻlsa null (UNSURE da qayd etilgan) */
  readonly cell: UaScaleCell | null;
  /** Qulaylik uchun maxrajlar roʻyxati (cell === null boʻlsa null) */
  readonly scales: readonly number[] | null;
  readonly src: UaTableSrc;
}

const sc = (scales: readonly number[], raw: string): UaScaleCell => ({ scales, raw });
const scArb = (raw: string): UaScaleCell => ({ scales: [], arbitrary: true, raw });
const scRef = (ref: string): UaScaleCell => ({ scales: [], ref, raw: ref });

const REF_CZ = 'ДБН Б.1.1-5 та ДБН В.1.2-4';

// --- 3.1 ДБН Б.1.1-14:2021, табл. 5.1 — Kompleks reja (Комплексний план) ---

const CP_STD = {
  'community-gt-50km2': sc([10000, 25000], '1:10000, 1:25000'),
  'community-lt-50km2': sc([5000, 10000], '1:5000, 1:10000'),
} as const;

const CP_LAND = {
  'community-gt-50km2': sc([10000], '1:10000'),
  'community-lt-50km2': sc([5000, 10000], '1:5000, 1:10000'),
} as const;

const CP_CZ = {
  'community-gt-50km2': scRef(REF_CZ),
  'community-lt-50km2': scRef(REF_CZ),
} as const;

/** ДБН Б.1.1-14:2021, табл. 5.1 — kompleks reja grafik materiallari va masshtablari */
export const UA_SCALES_COMPLEX_51: readonly UaScaleRow[] = [
  {
    id: 'cp-roztashuvannya-gromady',
    docType: 'complex-plan',
    part: 'mistobudivna',
    name: '1. Схема розташування територіальної громади в системі розселення',
    bySettlement: {
      'community-gt-50km2': scArb('У довільному масштабі'),
      'community-lt-50km2': scArb('У довільному масштабі'),
    },
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1094),
  },
  {
    id: 'cp-suchasne-vykorystannya',
    docType: 'complex-plan',
    part: 'mistobudivna',
    name: '2. План сучасного використання території та схема існуючих обмежень у використанні земель',
    bySettlement: CP_STD,
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1100),
  },
  {
    id: 'cp-proektnyy-plan',
    docType: 'complex-plan',
    part: 'mistobudivna',
    name: '3. Проектний план та схема проектних обмежень у використанні земель',
    bySettlement: CP_STD,
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1106),
  },
  {
    id: 'cp-funktsionalne-zonuvannya',
    docType: 'complex-plan',
    part: 'mistobudivna',
    name: '4. План функціонального зонування території',
    bySettlement: CP_STD,
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1112),
  },
  {
    id: 'cp-landshaftnyy-plan',
    docType: 'complex-plan',
    part: 'mistobudivna',
    name: '5. Ландшафтний план',
    bySettlement: CP_STD,
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1117),
  },
  {
    id: 'cp-transportna-mobilnist',
    docType: 'complex-plan',
    part: 'mistobudivna',
    name: '6.Схема транспортної мобільності та інфраструктури',
    bySettlement: CP_STD,
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1122),
  },
  {
    id: 'cp-inzhenerne-zabezpechennya',
    docType: 'complex-plan',
    part: 'mistobudivna',
    name: '7. Схема інженерного забезпечення території',
    bySettlement: CP_STD,
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1127),
  },
  {
    id: 'cp-inzhenerna-pidgotovka',
    docType: 'complex-plan',
    part: 'mistobudivna',
    name: '8. Схема інженерної підготовки та благоустрою території',
    bySettlement: CP_STD,
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1132),
  },
  {
    id: 'cp-itz-cz-myrnyy',
    docType: 'complex-plan',
    part: 'mistobudivna',
    name: '9. Схема Інженерно-технічних заходів цивільного захисту на мирний час*',
    bySettlement: CP_CZ,
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1137),
  },
  {
    id: 'cp-itz-cz-osoblyvyy',
    docType: 'complex-plan',
    part: 'mistobudivna',
    name: '10. Схема Інженерно-технічних заходів цивільного захисту на особливий період*',
    bySettlement: CP_CZ,
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1171),
  },
  {
    id: 'cp-inshi-skhemy',
    docType: 'complex-plan',
    part: 'mistobudivna',
    name: '11. Інші схеми, передбачені завданням, а також такі, що деталізують прийняті проектні рішення **',
    bySettlement: {
      'community-gt-50km2': scArb('У довільному масштабі, визначеному у завданні'),
      'community-lt-50km2': scArb('У довільному масштабі, визначеному у завданні'),
    },
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1174),
  },
  {
    id: 'cp-land-zbirnyy-plan',
    docType: 'complex-plan',
    part: 'zemlevporyadna',
    name: '1. Збірний план земельних ділянок, наданих та не наданих у власність чи користування',
    bySettlement: CP_LAND,
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1181),
  },
  {
    id: 'cp-land-rozpodil-zemel',
    docType: 'complex-plan',
    part: 'zemlevporyadna',
    name: '2. План розподілу земель за категоріями, власниками і користувачами, угіддями з відображенням наявних обмежень (обтяжень)',
    bySettlement: CP_LAND,
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1186),
  },
  {
    id: 'cp-land-sformovani-dilyanky',
    docType: 'complex-plan',
    part: 'zemlevporyadna',
    name: '3. План земельних ділянок, сформованих за результатами розроблення містобудівної документації, відомості про які підлягають внесенню до Державного земельного кадастру',
    bySettlement: CP_LAND,
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1192),
  },
  {
    id: 'cp-land-do-2004',
    docType: 'complex-plan',
    part: 'zemlevporyadna',
    name: '4. План земельних ділянок, право власності на які посвідчено до 2004 року та відомості про які не внесено до Державного земельного кадастру',
    bySettlement: CP_LAND,
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1199),
  },
  {
    id: 'cp-land-obmezhennya',
    docType: 'complex-plan',
    part: 'zemlevporyadna',
    name: '5. План обмежень у використанні земель, відомості про які підлягають внесенню до Державного земельного кадастру на підставі розробленої містобудівної документації',
    bySettlement: CP_LAND,
    src: mkSrc(DOC_SCALES, 'табл. 5.1', FILE_SCALES, 1206),
  },
];

// --- 3.2 ДБН Б.1.1-14:2021, табл. 6.1 — Bosh reja (Генеральний план населеного пункту) ---

const GP_STD = {
  'urban-ge-250k': sc([10000], '1:10000'),
  'urban-50k-250k': sc([10000, 5000], '1:10000, 1:5000'),
  'urban-lt-50k': sc([5000, 2000], '1:5000, 1:2000'),
  rural: sc([5000, 2000], '1:5000, 1:2000'),
} as const;

const GP_CZ = {
  'urban-ge-250k': scRef(REF_CZ),
  'urban-50k-250k': scRef(REF_CZ),
  'urban-lt-50k': scRef(REF_CZ),
  rural: scRef(REF_CZ),
} as const;

// 5 ta tekislangan satr (1:5000, 1:10000, 1:2000, 1:2000, 1:2000) 4 ustunga boʻlingan:
// 1- va 2-ustunlar chegarasi aniq emas → null (UNSURE da qayd etilgan), 3- va 4-ustunlar aniq 1:2000
const GP_LAND = {
  'urban-ge-250k': null,
  'urban-50k-250k': null,
  'urban-lt-50k': sc([2000], '1:2000'),
  rural: sc([2000], '1:2000'),
} as const;

/** ДБН Б.1.1-14:2021, табл. 6.1 — aholi punkti bosh rejasi grafik materiallari va masshtablari */
export const UA_SCALES_GENPLAN_61: readonly UaScaleRow[] = [
  {
    id: 'gp-roztashuvannya-np',
    docType: 'general-plan',
    part: 'mistobudivna',
    name: '1. Схема розташування населеного пункту в системі розселення',
    bySettlement: {
      'urban-ge-250k': sc([50000, 25000], '1:50000, 1:25000'),
      'urban-50k-250k': sc([25000, 10000], '1:25000, 1:10000'),
      'urban-lt-50k': sc([10000, 5000], '1:10000, 1:5000'),
      rural: scArb('у довільному масштабі'),
    },
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 1986),
  },
  {
    id: 'gp-suchasne-vykorystannya',
    docType: 'general-plan',
    part: 'mistobudivna',
    name: '2. План сучасного використання території та схема існуючих обмежень у використанні земель',
    bySettlement: GP_STD,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 1996),
  },
  {
    id: 'gp-proektnyy-plan',
    docType: 'general-plan',
    part: 'mistobudivna',
    name: '3. Проектний план та схема проектних обмежень у використанні земель',
    bySettlement: GP_STD,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 2006),
  },
  {
    id: 'gp-funktsionalne-zonuvannya',
    docType: 'general-plan',
    part: 'mistobudivna',
    name: '4. План функціонального зонування території',
    bySettlement: GP_STD,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 2015),
  },
  {
    id: 'gp-landshaftnyy-plan',
    docType: 'general-plan',
    part: 'mistobudivna',
    name: '5. Ландшафтний план*',
    bySettlement: GP_STD,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 2024),
  },
  {
    id: 'gp-transportna-mobilnist',
    docType: 'general-plan',
    part: 'mistobudivna',
    name: '6.Схема транспортної мобільності та інфраструктури',
    bySettlement: GP_STD,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 2032),
  },
  {
    id: 'gp-inzhenerne-zabezpechennya',
    docType: 'general-plan',
    part: 'mistobudivna',
    name: '7. Схема інженерного забезпечення території',
    bySettlement: GP_STD,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 2041),
  },
  {
    id: 'gp-inzhenerna-pidgotovka',
    docType: 'general-plan',
    part: 'mistobudivna',
    name: '8. Схема інженерної підготовки та благоустрою території',
    bySettlement: GP_STD,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 2050),
  },
  {
    id: 'gp-itz-cz-myrnyy',
    docType: 'general-plan',
    part: 'mistobudivna',
    name: '9.Схема Інженерно-технічних заходів цивільного захисту на мирний час **',
    bySettlement: GP_CZ,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 2059),
  },
  {
    id: 'gp-itz-cz-osoblyvyy',
    docType: 'general-plan',
    part: 'mistobudivna',
    name: '10.Схема Інженерно-технічних заходів цивільного захисту на особливий період **',
    bySettlement: GP_CZ,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 2062),
  },
  {
    id: 'gp-inshi-skhemy',
    docType: 'general-plan',
    part: 'mistobudivna',
    name: '11.Інші схеми, передбачені завданням, а також такі, що деталізують прийняті проектні рішення ***',
    bySettlement: {
      'urban-ge-250k': scArb('У довільному масштабі'),
      'urban-50k-250k': scArb('У довільному масштабі'),
      'urban-lt-50k': scArb('У довільному масштабі'),
      rural: scArb('У довільному масштабі'),
    },
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 2066),
  },
  {
    id: 'gp-land-zbirnyy-plan',
    docType: 'general-plan',
    part: 'zemlevporyadna',
    name: '1. Збірний план земельних ділянок, наданих та не наданих у власність чи користування',
    bySettlement: GP_LAND,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 2075),
  },
  {
    id: 'gp-land-rozpodil-zemel',
    docType: 'general-plan',
    part: 'zemlevporyadna',
    name: '2. План розподілу земель за категоріями, власниками і користувачами та план розподілу земель за угіддями з відображенням наявних обмежень (обтяжень)',
    bySettlement: GP_LAND,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 2105),
  },
  {
    id: 'gp-land-sformovani-dilyanky',
    docType: 'general-plan',
    part: 'zemlevporyadna',
    name: '3. План земельних ділянок, сформованих за результатами розроблення містобудівної документації, відомості про які підлягають внесенню до Державного земельного кадастру',
    bySettlement: GP_LAND,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 2125),
  },
  {
    id: 'gp-land-do-2004',
    docType: 'general-plan',
    part: 'zemlevporyadna',
    name: '4. План земельних ділянок, право власності на які посвідчено до 2004 року та відомості про які не внесено до Державного земельного кадастру',
    bySettlement: GP_LAND,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 2138),
  },
  {
    id: 'gp-land-obmezhennya',
    docType: 'general-plan',
    part: 'zemlevporyadna',
    name: '5. План обмежень у використанні земель, відомості про які підлягають внесенню до Державного земельного кадастру на підставі розробленої містобудівної документації',
    bySettlement: GP_LAND,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, 2152),
  },
];

// --- 3.3 ДБН Б.1.1-14:2021, табл. 7.1 — DPT (Детальний план території в межах населеного пункту) ---

const DPT_STD = {
  urban: sc([2000, 1000], '1:2000, 1:1000'),
  rural: sc([500, 1000, 2000], '1:500, 1:1000, 1:2000'),
} as const;

const DPT_CZ = {
  urban: scRef(REF_CZ),
  rural: scRef(REF_CZ),
} as const;

const DPT_UNSURE = {
  urban: null,
  rural: null,
} as const;

/** ДБН Б.1.1-14:2021, табл. 7.1 — aholi punkti ichidagi DPT grafik materiallari va masshtablari */
export const UA_SCALES_DPT_71: readonly UaScaleRow[] = [
  {
    id: 'dpt-roztashuvannya-terytorii',
    docType: 'dpt',
    part: 'mistobudivna',
    name: 'Схема розташування території детального плану території в системі планувальної структури населеного пункту',
    bySettlement: {
      urban: sc([5000, 10000], '1:5000, 1:10000'),
      rural: sc([2000, 5000, 10000], '1:2000, 1:5000, 1:10000'),
    },
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3005),
  },
  {
    id: 'dpt-suchasne-vykorystannya',
    docType: 'dpt',
    part: 'mistobudivna',
    name: 'Схема сучасного використання території та схема існуючих обмежень у використанні земель',
    bySettlement: DPT_STD,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3011),
  },
  {
    id: 'dpt-proektnyy-plan',
    docType: 'dpt',
    part: 'mistobudivna',
    name: 'Проектний план та схема проектних обмежень у використанні земель',
    bySettlement: DPT_STD,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3017),
  },
  {
    id: 'dpt-funktsionalne-zonuvannya',
    docType: 'dpt',
    part: 'mistobudivna',
    name: 'План функціонального зонування території',
    bySettlement: DPT_STD,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3023),
  },
  {
    id: 'dpt-transportna-mobilnist',
    docType: 'dpt',
    part: 'mistobudivna',
    name: 'Схема транспортної мобільності та інфраструктури',
    bySettlement: DPT_STD,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3028),
  },
  {
    id: 'dpt-inzhenerne-zabezpechennya',
    docType: 'dpt',
    part: 'mistobudivna',
    name: 'Схема інженерного забезпечення території',
    bySettlement: DPT_STD,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3033),
  },
  {
    id: 'dpt-inzhenerna-pidgotovka',
    docType: 'dpt',
    part: 'mistobudivna',
    name: 'Схема інженерної підготовки, благоустрою території та вертикального планування',
    bySettlement: DPT_STD,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3038),
  },
  {
    id: 'dpt-itz-cz-myrnyy',
    docType: 'dpt',
    part: 'mistobudivna',
    name: 'Схема інженерно-технічних заходів цивільного захисту на мирний час',
    bySettlement: DPT_CZ,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3044),
  },
  {
    id: 'dpt-itz-cz-osoblyvyy',
    docType: 'dpt',
    part: 'mistobudivna',
    name: 'Схема інженерно-технічних заходів цивільного захисту на особливий час',
    bySettlement: DPT_CZ,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3048),
  },
  {
    id: 'dpt-plan-chervonykh-liniy',
    docType: 'dpt',
    part: 'mistobudivna',
    name: 'План червоних ліній',
    bySettlement: DPT_UNSURE,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3070),
  },
  {
    id: 'dpt-poperechni-profili',
    docType: 'dpt',
    part: 'mistobudivna',
    name: 'Креслення поперечних профілів вулиць',
    bySettlement: DPT_UNSURE,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3073),
  },
  {
    id: 'dpt-inshi-skhemy',
    docType: 'dpt',
    part: 'mistobudivna',
    name: 'Інші схеми*, за необхідністю',
    bySettlement: DPT_UNSURE,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3079),
  },
  {
    id: 'dpt-land-suchasne-vykorystannya',
    docType: 'dpt',
    part: 'zemlevporyadna',
    name: 'План сучасного використання земель за формою власності із зазначенням категорій та виду цільового призначення, з урахуванням наявних обмежень та обтяжень',
    bySettlement: DPT_UNSURE,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3085),
  },
  {
    id: 'dpt-land-sformovani-dilyanky',
    docType: 'dpt',
    part: 'zemlevporyadna',
    name: 'План земельних ділянок, сформованих за результатами розроблення детального плану, відомості про які підлягають внесенню до Державного земельного кадастру',
    bySettlement: DPT_STD,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3092),
  },
  {
    id: 'dpt-land-do-2004',
    docType: 'dpt',
    part: 'zemlevporyadna',
    name: 'План земельних ділянок, право власності на які посвідчено до 2004 року та відомості про які не внесено до Державного земельного кадастру **',
    bySettlement: DPT_STD,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3112),
  },
  {
    id: 'dpt-land-obmezhennya',
    docType: 'dpt',
    part: 'zemlevporyadna',
    name: 'План обмежень у використанні земель, відомості про які підлягають внесенню до Державного земельного кадастру на підставі розробленої містобудівної документації',
    bySettlement: DPT_STD,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, 3119),
  },
];

// --- 4. ДБН А.2.2-3:2014, додаток Г, п. Г.2 — Eskiz loyihasi (ЕП) masshtablari ---

/** ДБН А.2.2-3:2014 (Зміни № 1–2), додаток Г, п. Г.2 — vaziyat rejasi va bosh reja sxemasi masshtablari */
export const UA_SCALES_EP_G2: readonly UaScaleRow[] = [
  {
    id: 'ep-sytuatsiynyy-plan',
    docType: 'ep',
    part: 'osnovni-kreslennya',
    name: 'Ситуаційний план у масштабі 1: 2 000, 1: 5 000 або 1: 10 000.',
    bySettlement: {
      any: sc([2000, 5000, 10000], '1: 2 000, 1: 5 000 або 1: 10 000'),
    },
    src: mkSrc(DOC_EP, 'додаток Г, п. Г.2, підп. 1', FILE_EP, 1267),
  },
  {
    id: 'ep-skhema-genplanu',
    docType: 'ep',
    part: 'osnovni-kreslennya',
    name: 'Схема генерального плану у масштабі 1: 500 або 1: 1 000.',
    bySettlement: {
      any: sc([500, 1000], '1: 500 або 1: 1 000'),
    },
    src: mkSrc(DOC_EP, 'додаток Г, п. Г.2, підп. 2', FILE_EP, 1269),
  },
];

/** Barcha chizma masshtablari birlashgan roʻyxati (табл. 5.1, 6.1, 7.1 va п. Г.2) */
export const UA_SCALES: readonly UaScaleRow[] = [
  ...UA_SCALES_COMPLEX_51,
  ...UA_SCALES_GENPLAN_61,
  ...UA_SCALES_DPT_71,
  ...UA_SCALES_EP_G2,
];

// ---------------------------------------------------------------------------
// UNSURE — PDF tekislanishi sababli aniq bogʻlab boʻlmagan kataklar roʻyxati
// ---------------------------------------------------------------------------

const GP_LAND_UNSURE_REASON =
  'PDF tekislashida 4 ustun oʻrniga 5 satr (1:5000, 1:10000, 1:2000, 1:2000, 1:2000) chiqqan; 1-ustun (250 і більше) va 2-ustun (від 50 до 250) oʻrtasidagi chegara ([5000, 10000] / [2000] yoki [5000] / [10000, 2000]) matndan aniq ajralmaydi.';

const gpLandUnsure = (rowId: string, line: number, rawLines: readonly string[]): readonly UaUnsureCell[] => [
  {
    table: 'UA_SCALES_GENPLAN_61',
    rowId,
    field: 'bySettlement.urban-ge-250k',
    rawLines,
    reason: GP_LAND_UNSURE_REASON,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, line),
  },
  {
    table: 'UA_SCALES_GENPLAN_61',
    rowId,
    field: 'bySettlement.urban-50k-250k',
    rawLines,
    reason: GP_LAND_UNSURE_REASON,
    src: mkSrc(DOC_SCALES, 'табл. 6.1', FILE_SCALES, line),
  },
];

const dptUnsure = (
  rowId: string,
  line: number,
  rawLines: readonly string[],
  reason: string,
): readonly UaUnsureCell[] => [
  {
    table: 'UA_SCALES_DPT_71',
    rowId,
    field: 'bySettlement.urban',
    rawLines,
    reason,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, line),
  },
  {
    table: 'UA_SCALES_DPT_71',
    rowId,
    field: 'bySettlement.rural',
    rawLines,
    reason,
    src: mkSrc(DOC_SCALES, 'табл. 7.1', FILE_SCALES, line),
  },
];

/** Ishonch bilan ustunga bogʻlab boʻlmagan barcha kataklar (jadvalda `null` qiymatga ega) */
export const UNSURE: readonly UaUnsureCell[] = [
  ...gpLandUnsure('gp-land-zbirnyy-plan', 2075, ['2078: 1:5000', '2079: 1:10000', '2080: 1:2000', '2081: 1:2000', '2082: 1:2000']),
  ...gpLandUnsure('gp-land-rozpodil-zemel', 2105, ['2120: 1:5000', '2121: 1:10000', '2122: 1:2000', '2123: 1:2000', '2124: 1:2000']),
  ...gpLandUnsure('gp-land-sformovani-dilyanky', 2125, ['2133: 1:5000', '2134: 1:10000', '2135: 1:2000', '2136: 1:2000', '2137: 1:2000']),
  ...gpLandUnsure('gp-land-do-2004', 2138, ['2147: 1:5000', '2148: 1:10000', '2149: 1:2000', '2150: 1:2000', '2151: 1:2000']),
  ...gpLandUnsure('gp-land-obmezhennya', 2152, ['2162: 1:5000', '2163: 1:10000', '2164: 1:2000', '2165: 1:2000', '2166: 1:2000']),
  ...dptUnsure(
    'dpt-plan-chervonykh-liniy',
    3070,
    ['3070: 10', '3071: План червоних ліній', '3072: (boʻsh)'],
    'PDF matnida 10-qator ostida masshtab boʻsh chiqqan; masshtablar 11-qator ostiga siljigan boʻlishi mumkin.',
  ),
  ...dptUnsure(
    'dpt-poperechni-profili',
    3073,
    ['3073: 11', '3074: Креслення поперечних профілів вулиць', '3075: 1:2000, 1:1000', '3076: 1:500, 1:1000,', '3077: 1:2000'],
    '10-qator va «Інші схеми*» qatori boʻsh boʻlgani (xuddi 7.2-jadvaldagi 3169–3177 siljish kabi) va 6.25.6-bandda (2448-satr) koʻndalang profillar 1:200 ekani sababli 3075–3077 satrlarini 11-qatorga ishonch bilan bogʻlab boʻlmaydi.',
  ),
  ...dptUnsure(
    'dpt-inshi-skhemy',
    3079,
    ['3079: Інші схеми*, за необхідністю', '3080: (boʻsh)', '3081: (boʻsh)'],
    'PDF matnida «Інші схеми*, за необхідністю» qatorining har ikki ustuni boʻsh chiqqan.',
  ),
  ...dptUnsure(
    'dpt-land-suchasne-vykorystannya',
    3085,
    ['3085: 12', '3086–3089: План сучасного використання земель...', '3090: (boʻsh)', '3091: (boʻsh)'],
    'PDF matnida 12-qator masshtab kataklari boʻsh chiqqan (ehtimol PDF da 13–15 qatorlar bilan vertikal birlashtirilgan).',
  ),
];

// ---------------------------------------------------------------------------
// Qidiruv yordamchi funksiyalari (nomaʼlum kirishda null qaytaradi)
// ---------------------------------------------------------------------------

const STREET_BY_ID: ReadonlyMap<string, UaStreetRow> = new Map(UA_STREETS_51.map(r => [r.id, r]));
const GREEN_BY_ID: ReadonlyMap<string, UaGreenRow> = new Map(UA_GREEN_82.map(r => [r.id, r]));

const VALID_SETTLEMENTS: Readonly<Record<UaScaleDocType, readonly UaScaleSettlement[]>> = {
  'complex-plan': ['community-gt-50km2', 'community-lt-50km2'],
  'general-plan': ['urban-ge-250k', 'urban-50k-250k', 'urban-lt-50k', 'rural'],
  dpt: ['urban', 'rural'],
  ep: ['any'],
};

const SCALES_BY_DOC: Readonly<Record<UaScaleDocType, readonly UaScaleRow[]>> = {
  'complex-plan': UA_SCALES_COMPLEX_51,
  'general-plan': UA_SCALES_GENPLAN_61,
  dpt: UA_SCALES_DPT_71,
  ep: UA_SCALES_EP_G2,
};

/** ДБН В.2.3-5:2018 (табл. 5.1) boʻyicha koʻcha toifasi satrini topish; nomaʼlum id → null */
export function uaStreet(id: string): UaStreetRow | null {
  return STREET_BY_ID.get(id) ?? null;
}

/** ДБН Б.2.2-12:2019 (табл. 8.2) boʻyicha toʻliq satrni topish; nomaʼlum id → null */
export function uaGreen(id: string): UaGreenRow | null {
  return GREEN_BY_ID.get(id) ?? null;
}

/** ДБН Б.2.2-12:2019 (табл. 8.2) boʻyicha eng kam koʻkalamzorlashtirish foizini olish; nomaʼlum id → null */
export function uaGreenMin(id: string): number | null {
  const row = GREEN_BY_ID.get(id);
  return row ? row.minGreenPct : null;
}

/**
 * Hujjat turi, aholi punkti (hudud) toifasi va ixtiyoriy varaq (id yoki asl nom) boʻyicha masshtablarni topish.
 * - `sheet` koʻrsatilmasa: mazkur hujjat va toifa uchun barcha varaqlar roʻyxatini qaytaradi.
 * - `sheet` koʻrsatilsa: mos bitta varaq yozuvini qaytaradi (noaniq katakda `cell: null, scales: null`).
 * - Nomaʼlum `docType`, mos kelmaydigan `settlement` yoki nomaʼlum `sheet` boʻlsa `null` qaytaradi.
 */
export function uaScales(docType: UaScaleDocType, settlement: UaScaleSettlement): readonly UaScaleMatch[] | null;
export function uaScales(docType: UaScaleDocType, settlement: UaScaleSettlement, sheet: string): UaScaleMatch | null;
export function uaScales(docType: string, settlement: string): readonly UaScaleMatch[] | null;
export function uaScales(docType: string, settlement: string, sheet: string): UaScaleMatch | null;
export function uaScales(
  docType: string,
  settlement: string,
  sheet?: string,
): readonly UaScaleMatch[] | UaScaleMatch | null {
  if (!(docType in SCALES_BY_DOC)) return null;
  const dt = docType as UaScaleDocType;
  const allowed = VALID_SETTLEMENTS[dt];
  if (!allowed.includes(settlement as UaScaleSettlement)) return null;
  const st = settlement as UaScaleSettlement;
  const rows = SCALES_BY_DOC[dt];

  const toMatch = (row: UaScaleRow): UaScaleMatch => {
    const cell = row.bySettlement[st] ?? null;
    return {
      id: row.id,
      docType: row.docType,
      part: row.part,
      name: row.name,
      settlement: st,
      cell,
      scales: cell ? cell.scales : null,
      src: row.src,
    };
  };

  if (sheet !== undefined) {
    const found = rows.find(r => r.id === sheet || r.name === sheet);
    return found ? toMatch(found) : null;
  }
  return rows.map(toMatch);
}
