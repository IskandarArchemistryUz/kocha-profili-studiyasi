/**
 * 16.12 Albom darajalari (egasi): Yengil · TIA (texnik-iqtisodiy asoslash, feasibility study) · Batafsil master reja.
 * Daraja — «Albom tarkibi»dagi materiallar toʻplami: tanlansa, shu materiallar albomga kiradi, qolganlari chiqadi
 * (Ctrl+Z bilan qaytariladi). Sahifalar roʻyxati albom kanvasidagi (albom-16-12/kanvas/Main) darajalardan olingan;
 * hozircha faqat Chizmadonda bor materiallar bilan. Yangi sahifa turlari (qisqa xulosa, pul oqimi…) albom ishida qoʻshiladi —
 * ularni shu yerdagi roʻyxatlarga qoʻshish kifoya.
 */
export type LevelId = 'yengil' | 'tia' | 'batafsil';
/** name — tarjima kaliti («Yengil»/«Batafsil» boshqa joyda boshqa maʼnoda band) */
export interface Level { id: LevelId; name: string; sub: string; note: string; has: (id: string) => boolean }

/** Yengil: muqova, joylashuv va cheklovlar, bosh reja, hajm (izohli), renderlar, iqtisod */
// 18.12 (albom tekshiruvi): Yengil ham muqova, qisqa xulosa, yangi «Koʻrsatkichlar» va «Pul oqimi» sahifalari bilan (eski TIK jadvali va moliya varagʻi oʻrnida)
// 22.12: «Hudud va iqlim» (p:page:a:hud) — «Loyiha albomi»da loc0…izoh shu sahifa ichida; boshqa maketlarda ular oʻz kataklarida
const YENGIL = new Set(['p:axo:fasad', 'p:page:a:muq', 'p:page:a:xul', 'p:page:a:hud', 'loc0', 'loc1', 'loc2', 'legend', 'pass', 'izoh', 'sun', 'p:plan:cheklov', 'p:plan:bosh', 'p:axo:qavatlilik', 'p:page:a:tik', 'p:page:a:pul', 'p:scene']);
/** TIA: Yengil + kontekst, transport, zonalar va yashil karkas, hajmlar, quyosh, kvartiralar, ijtimoiy taʼminot, meʼyorlar, navbatlar, SWOT */
const TIA = new Set([...[...YENGIL].filter(id => id !== 'p:plan:cheklov'), 'p:plan:svc:bekat', 'p:plan:svc:metro',
  // 22.12 (egasi: «yirikroq va koʻrinadigan qilish kerak»): katta loyihada aksonometriyaning 1:1 000 dagi yirik boʻlagi — alohida sahifa (p:axo:yirik)
  'p:plan', 'p:plan:fn', 'p:plan:yashil', 'p:yashilbal', 'p:axo:oq', 'p:axo:yirik', 'p:axo:kontekst', 'p:plan:qavat',
  'p:plan:svc:maktab', 'p:plan:svc:poliklinika', 'p:plan:navbat', 'p:navbatlar',
  // 17.12 (albom): yangi uslubdagi iqtisodiy sahifalar — chizmadon/albom; «Sezgirlik va SWOT» eski «SWOT tahlili» (p:page:swot) oʻrnini oladi, u Batafsilda qoladi
  // «Koʻrsatkichlar» (p:page:a:tik) — TIK jadvali (p:tik) va yer balansi (p:balans) oʻrnida; p:tik Yengil va Batafsilda, p:balans Batafsilda qoladi.
  // «Ijtimoiy taʼminot» (p:page:a:ijt) bogʻcha xizmat radiusi rejasi (p:plan:svc:mtm) oʻrnida — u Batafsilda qoladi.
  // «Kvartira tarkibi» (p:page:a:kv) daha boʻyicha kvartirografiya varaqlari (p:aptblk:…, har dahaga bittadan) oʻrnida — ular Batafsilda qoladi
  // «Koʻchalar va transport» (p:page:a:kocha) transport sxemasi (p:plan:transport) va uning jadvali (p:transportbal) oʻrnida — ular Batafsilda qoladi
  // «Quyosh va soya» (p:page:a:quyosh) quyosh yoʻli (sun), kun uzunligi (day) va insolyatsiya rejasi (p:plan:insol) oʻrnida — ular Batafsilda qoladi
  // «Hovli landshafti» (p:page:a:hovli) butun mavze landshaft rejasi (p:plan:landshaft) oʻrnida — u Batafsilda qoladi
  // «Joylashuv va kontekst» (p:page:a:joy) vaziyat sxemasi (p:plan:vaziyat) oʻrnida — u Batafsilda qoladi (Toshkentdan tashqarida sahifa yoʻq)
  // «Huquqiy rejim» (p:page:a:huq) cheklovlar rejasi (p:plan:cheklov) oʻrnida — u Yengil va Batafsilda qoladi (bosh reja va cheklov boʻlmasa sahifa yoʻq)
  // «Meʼyorlar reyestri» (p:page:a:mey) «Meʼyoriy tekshiruv» jadvali (p:norm) oʻrnida — u Batafsilda qoladi
  // «Qisqa xulosa» (p:page:a:xul) — yangi, hech nimaning oʻrnida emas (albom boshida)
  // 18.12: muqova pastki qismi (p:page:a:muq — nom, koʻrsatkichlar, qurilish izi, mundarija; faqat «Loyiha albomi»da, render bilan bitta varaqda)
  'p:page:a:muq', 'p:page:a:xul', 'p:page:a:joy', 'p:page:a:huq', 'p:page:a:mey', 'p:page:a:pul', 'p:page:a:sezgir', 'p:page:a:tik', 'p:page:a:ijt', 'p:page:a:kv', 'p:page:a:kocha', 'p:page:a:quyosh', 'p:page:a:hovli']);
/** 18.12 (albom tekshiruvi, egasi «toʻliq qayta tuzish»: Batafsil 64 varaq, yarmi takror): yangi albom sahifalari oʻrnini olgan eski varaqlar
 *  Batafsilga ham kirmaydi (qoʻlda yoqsa boʻladi). TIA da ham: «Ijtimoiy ehtiyoj» jadvali (→ «Ijtimoiy taʼminot») va eski moliya varagʻi (→ «Pul oqimi»). */
const REPLACED = new Set(['p:page:swot', 'p:page:tia', 'p:tik', 'p:balans', 'p:norm', 'p:ehtiyoj', 'p:plan:vaziyat', 'p:plan:transport', 'p:transportbal',
  'p:plan:insol', 'p:axo:figura', 'p:axo:funksiya']);
const aptBlk = (id: string) => id.startsWith('p:aptblk:');
/** namuna maʼlumot (ERA5 ulanmagan) hech bir darajaga kirmaydi */
const SAMPLE = new Set(['temp']);
/** Render va boshqa xizmatlardan «Chizmadonga» yuborilganlar (i:…) — har darajada */
const inbox = (id: string) => id.startsWith('i:');
/** bino/qavat rejalari (p:apt:…) — faqat qoʻlda; daha kvartirografiyasi (p:aptblk:…) — Batafsilda (TIA da «Kvartira tarkibi» sahifasi) */
const aptPlan = (id: string) => /^p:apt(?:nav|x)?:/.test(id);

export const LEVELS: Level[] = [
  { id: 'yengil', name: 'Yengil (albom darajasi)', sub: 'birinchi uchrashuv', note: 'Birinchi uchrashuv uchun: joy, bosh reja, hajm, render va iqtisod — bir necha sahifa.', has: id => YENGIL.has(id) || inbox(id) },
  { id: 'tia', name: 'TIA (albom darajasi)', sub: 'investor va bank', note: 'Texnik-iqtisodiy asoslash (feasibility study): investor va bank uchun, har qaror raqam bilan asoslanadi.', has: id => TIA.has(id) || inbox(id) },
  { id: 'batafsil', name: 'Batafsil (albom darajasi)', sub: 'rasmiy topshirish', note: 'Batafsil master reja: rasmiy topshirish uchun barcha qadamlar natijasi.', has: id => !SAMPLE.has(id) && !aptPlan(id) && !aptBlk(id) && !REPLACED.has(id) },
];

type M = { id: string; visible: boolean; pair?: string };
/** juft material (vaziyat sxemasi, eksplikatsiya) asosiy rejasi bilan birga kiradi */
export const inLevel = (l: Level, m: M): boolean => l.has(m.id) || (!!m.pair && l.has(m.pair) && !REPLACED.has(m.id));
/** joriy tarkib qaysi darajaga toʻliq mos (boʻlmasa — null: foydalanuvchi oʻzi tanlagan); maʼlumoti yoʻq material hisobga olinmaydi */
export function levelOf(mats: M[], has: (m: M) => boolean = () => true): Level | null {
  return LEVELS.find(l => mats.every(m => (inLevel(l, m) ? m.visible || !has(m) : !m.visible))) ?? null;
}

/** albom tarkibi versiyasi: darajalar roʻyxati oʻzgarganda oshiriladi; eski versiyada saqlangan albom bir marta toʻldiriladi (darajaTikla) */
export const TARKIB_V = 1;
/** darajaga qaytgan materiallar: eski albomda daraja ularni «oʻchiq» deb saqlagan (quyosh yoʻli — 22.12 da Yengil va TIA ga qaytdi) */
const QAYTGAN = new Set(['sun']);
/**
 * 22.12: eski versiyada saqlangan albom oʻz darajasida ochilsin. Daraja tanlanganda hamma materialning holati saqlanadi, shuning uchun:
 *  · keyin paydo boʻlgan material («Hudud va iqlim» sahifasi, aksonometriyaning yirik boʻlagi) roʻyxatda yoʻq — sukut boʻyicha yoqilib, Yengil albomga
 *    begona varaq qoʻshardi;
 *  · darajaga qaytgan material oʻchiqligicha qolardi.
 * Natija — id → koʻrinadi; saqlangan boshqa tanlovlarga tegilmaydi. Daraja tanlanmagan albomda (bir-ikki material qoʻlda oʻzgartirilgan) — boʻsh.
 */
export function darajaTikla<T extends M>(mats: T[], sets: Record<string, { visible?: boolean } | undefined>, bor: (m: T) => boolean): Record<string, boolean> {
  const sq = (m: T) => sets[m.id]?.visible, bilgan = mats.filter(m => sq(m) !== undefined && !QAYTGAN.has(m.id)), out: Record<string, boolean> = {};
  if (bilgan.length < 0.7 * mats.length) return out;
  // eng yaqin daraja: ustiga bir necha material qoʻlda qoʻshilgan yoki olingan boʻlishi mumkin
  const farq = LEVELS.map(l => ({ l, n: bilgan.filter(m => inLevel(l, m) !== sq(m)).length })).sort((a, b) => a.n - b.n)[0];
  if (farq.n > 0.15 * bilgan.length) return out;
  for (const m of mats) {
    if (sq(m) === undefined) out[m.id] = inLevel(farq.l, m) && bor(m);
    else if (!sq(m) && QAYTGAN.has(m.id) && inLevel(farq.l, m)) out[m.id] = true;
  }
  return out;
}
