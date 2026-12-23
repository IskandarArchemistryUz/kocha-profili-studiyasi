/**
 * 23.12: «Buyruq» va «Yordamchi» matnlari tanlangan tilda chiqadi. Qismlardan yigʻiladigan izohlar har tilda oʻz tartibida
 * (tushun.ts), dvigatel xabarlari — lugʻat andozalari bilan. Ruscha natijada lotin harfli soʻz qolmasligi kerak.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { AmalX } from '../../src/agent/buyruq/tur';

const Q = (x: string): string[] => (x.replace(/\b[A-Z]-\d+(\.\d+)?\b/g, ' ').match(/[A-Za-zʻʼ’]{2,}/g) ?? []).filter(w => !['Lab', 'Claude', 'Enter', 'Esc', 'JSON', 'rrggbb'].includes(w));
let I: typeof import('../../src/i18n'), T: typeof import('../../src/agent/buyruq/tushun'), N: typeof import('../../src/agent/buyruq/nima'), Y: typeof import('../../src/agent/buyruq/yadro');
beforeAll(async () => {
  (globalThis as any).document = { documentElement: {} }; 
  I = await import('../../src/i18n'); T = await import('../../src/agent/buyruq/tushun'); N = await import('../../src/agent/buyruq/nima'); Y = await import('../../src/agent/buyruq/yadro');
});

/** Har amalning har koʻrinishi */
const AMALLAR: AmalX[] = [
  { amal: 'qavat', qamrov: { bino: ['B-1', 'B-2'] }, tur: 'kopi', n: 9 }, { amal: 'qavat', qamrov: { daha: ['D-1'] }, tur: 'kami', n: 3 }, { amal: 'qavat', qamrov: { daha: ['D-1', 'D-2'], tomon: 'shimol' }, tur: 'aniq', n: 5 },
  { amal: 'qavat', qamrov: { kocha: ['K-1'], qavatDan: 3, qavatGacha: 9, tashqari: { bino: ['B-4'] } }, tur: 'farq', n: 2 }, { amal: 'qavat', qamrov: { hammasi: true, qavatDan: 9 }, tur: 'farq', n: -1 }, { amal: 'qavat', qamrov: { bino: ['B-1', 'B-2', 'B-3', 'B-4', 'B-5', 'B-6', 'B-7'], qavatGacha: 4 }, tur: 'farq', n: 1 },
  { amal: 'birinchi_qavat', qamrov: { kocha: ['K-2'] }, vazifa: 'savdo', qavat: 2 }, { amal: 'birinchi_qavat', vazifa: 'turar', qavat: 1 }, { amal: 'birinchi_qavat', vazifa: 'aralash', qavat: 1 }, { amal: 'birinchi_qavat', vazifa: 'yordamchi', qavat: 1 },
  { amal: 'funksiya', qamrov: { daha: ['D-1'] }, vazifa: 'maktab' },
  { amal: 'joylash', qamrov: { daha: ['D-1'] }, tipologiya: 'perimetr', minQavat: 3, maxQavat: 7, umn: 1.5, chekinish: 6, parking: 'yer_osti', savdoQavat: 1, boshqaVariant: true }, { amal: 'joylash', qamrov: { daha: ['D-1'] }, parking: 'yoq' }, { amal: 'joylash', qamrov: { daha: ['D-1'] } },
  { amal: 'kocha_profili', kocha: ['K-1'], profil: 'mahalla-15', binolar: 'qayta' }, { amal: 'kocha_profili', kocha: ['K-1', 'K-2'], profil: 'mahalla-15', binolar: 'qolsin' }, { amal: 'kocha_profili', profil: 'mahalla-15' },
  { amal: 'xonadon', tarkib: [30, 40, 20, 10], olcham: 'S' }, { amal: 'xonadon', olcham: 'L' }, { amal: 'xonadon', olcham: 'M' },
  { amal: 'tom', qamrov: { hammasi: true }, quyosh: 40, yashil: 30 },
  { amal: 'meyor_tuzat', qoida: ['hammasi'] }, { amal: 'ochir', qamrov: { daha: ['D-1'] } }, { amal: 'ochir' },
  { amal: 'sur', yon: 'shimol', m: 3 }, { amal: 'sur', yon: 'kochadan', m: 'max' }, { amal: 'sur', yon: 'qoshnidan', oraliq: 12 },
  { amal: 'bur', kocha: true }, { amal: 'bur', gradus: 15 }, { amal: 'bur', gradus: -7.5 },
  { amal: 'olcham', tur: 'aniq', nima: 'en', m: 14 }, { amal: 'olcham', tur: 'farq', nima: 'uzunlik', m: -5 }, { amal: 'devor', devor: 'janub', m: 2 }, { amal: 'devor', devor: 'kocha', m: -1.5 }, { amal: 'devor', m: 1 },
  { amal: 'pogona', olib: true }, { amal: 'pogona', qavatdan: 5, m: 3 }, { amal: 'pogona', m: 2 },
  { amal: 'nusxa', soni: 3, yon: 'sharq' }, { amal: 'nusxa', soni: 1 }, { amal: 'bol', soni: 2, oraliq: 6 }, { amal: 'bol' },
  { amal: 'korinish', material: 'gisht', rang: '#a8432f', deraza: 'panorama', balkon: 'yoq', tom: 'tekis' }, { amal: 'korinish', rang: '#123456' },
  { amal: 'bino_funksiya', vazifa: 'savdo' }, { amal: 'navbat', n: 2 }, { amal: 'dek', bino: 'B-5' }, { amal: 'birinchi_balandlik', m: 4.5 }, { amal: 'yangi_bino', qavat: 9, vazifa: 'turar' }, { amal: 'yangi_bino' }, { amal: 'qizildan' },
  { amal: 'kocha_en', tur: 'farq', m: 3 }, { amal: 'kocha_en', tur: 'aniq', m: 20 },
  { amal: 'kocha_qism', qism: 'velo', ish: 'qosh', tomon: 'shimol', m: 2 }, { amal: 'kocha_qism', qism: 'yash', ish: 'olib', tomon: 'ikki' }, { amal: 'kocha_qism', qism: 'qat', ish: 'soni', soni: 4 }, { amal: 'kocha_qism', qism: 'piy', ish: 'farq', m: -1, jami: 'shu' }, { amal: 'kocha_qism', qism: 'bus', ish: 'eni', m: 3.5 },
  { amal: 'kocha_sur', yon: 'janub', m: 5 }, { amal: 'kocha_ochir' },
  { amal: 'atrof_bino', ish: 'saqla' }, { amal: 'atrof_bino', ish: 'buz' }, { amal: 'atrof_bino', ish: 'olib' }, { amal: 'atrof_bino', ish: 'qaytar' }, { amal: 'atrof_bino', ish: 'turar' }, { amal: 'atrof_bino', ish: 'noturar' },
  { amal: 'atrof_yol', ish: 'olib' }, { amal: 'atrof_yol', ish: 'loyihaga' }, { amal: 'atrof_yol', ish: 'qaytar' },
];
/** Dvigatel xabarlari haqiqiy koʻrinishda: ichidagi sabab, tomon va oʻlchamlar ham tarjima boʻlishi kerak */
const XABARLAR = [
  'Bu buyruq tanlangan obyektga mos emas. Kerakli obyekt: Koʻcha. Tanlangani: Bino.', 'Bu buyruq tanlangan obyektga mos emas. Kerakli obyekt: Mavjud bino. Tanlangani: Mavjud yoʻl.', 'Bu buyruq tanlangan obyektga mos emas. Kerakli obyekt: Daha. Tanlangani: Bino.',
  'B-3: shimolga joy yoʻq, koʻcha yoʻlagiga chiqadi. Boʻsh tomonlar: janubga 12 m, sharqqa 60 m dan koʻp.', 'B-3: gʻarbga joy yoʻq, uchastka chegarasidan chiqadi. Boshqa tomonlarda ham boʻsh joy yoʻq.', 'B-3: janubi-sharqqa joy yoʻq, B-4 ustiga tushadi. Boʻsh tomonlar: shimoli-gʻarbga 5 m.',
  'B-3 stilobat: uning balandligi ustidagi seksiyalarni ham koʻtaradi. Qavatni ustidagi seksiyaga bering.', 'B-3 ustidagi B-4, B-5 birga oʻzgardi.',
  'B-1, B-2: shimolga 2,5 m ichkariga surildi', '5 ta bino (9 seksiya): gʻarbga 3 m ichkariga surildi', 'Ichkariga surishga joy yoʻq: B-1: B-4 ustiga tushadi.', 'Toʻliq sigʻmadi: B-1: koʻcha yoʻlagiga chiqadi.', 'Yer osti avtoturargoh pandusi va shaxtalari yangi joyga moslandi.',
  'B-1 va B-4 orasi hozir ham 12 m.', 'B-4 bilan orasi 12 m edi.', '6,2 m dan keyin B-4 ustiga tushadi.', '6,2 m dan keyin qoʻshni bino bilan oraliq meʼyordan (79-band) kam boʻladi.', '10 m sigʻmadi: koʻcha yoʻlagiga chiqadi. Mumkin boʻlgan eng uzoq joy, 4,5 m.', 'B-1: shimolga 3 m surildi', 'B-1, B-2: janubi-gʻarbga 3 m surildi',
  'B-1: 15° burishga joy yoʻq, B-4 ustiga tushadi. Koʻpi bilan 6°.', 'B-1: 15° burishga joy yoʻq, uchastka chegarasidan chiqadi.', '15° sigʻmadi: B-4 ustiga tushadi. Mumkin boʻlgani 7°.', 'B-1 koʻchaga parallel qoʻyildi (12° burildi)', 'B-1 soat strelkasi boʻyicha 15° burildi', 'B-1 soat strelkasiga teskari 15° burildi', 'B-1 hozir ham koʻchaga parallel turibdi.',
  'B-1 eni hozir ham 14 m.', 'B-1 uzunligi hozir ham 42 m.', 'B-1 eni 14 m: 4 m juda kichik (kamida 6 m).', 'B-1 uzunligi 42 m: kattalashtirishga joy yoʻq. Sababi: B-4 ustiga tushadi.', 'B-1 eni 14 m: kichraytirishga joy yoʻq.', 'B-1 uzunligi 42 m: kichraytirishga joy yoʻq.', 'B-1 eni 14 m: kattalashtirishga joy yoʻq. Sababi: koʻcha yoʻlagiga chiqadi.', '18 m sigʻmadi: devor qoʻshni devorga yetib qoladi. Mumkin boʻlgani 16 m.',
  'B-1 eni 14 m dan 16 m ga keldi (shimoliy devori surildi)', 'B-1 uzunligi 42 m dan 38 m ga keldi (janubi-sharqiy devori surildi)', 'B-1 janubiy devorini tashqariga surishga joy yoʻq: B-4 ustiga tushadi.', 'B-1 gʻarbiy devorini ichkariga surishga joy yoʻq: bino eni 6 m dan kichik boʻladi.', 'B-1 janubiy devori 2 m tashqariga surildi (14 → 16 m)', 'B-1 sharqiy devori 1,5 m ichkariga surildi (14 → 12,5 m)',
  'B-1 pogʻonasiz.', 'B-1 pogʻonasi olib tashlandi', 'B-1 5-qavatdan boshlab hamma tomondan 3 m ichkariga olindi', 'B-1 5-qavatdan boshlab janubiy tomoni 3 m ichkariga olindi', 'B-1 4 qavatli: 7-qavati yoʻq.', 'B-1 eni 12 m: 5 m chekinsa, yuqori qavatlar 5 m dan tor boʻlib qoladi.', '5 m chekinsa, yuqori qavatlar 5 m dan tor boʻladi. Mumkin boʻlgani 3 m.',
  'B-1 nusxasiga bu tomonda joy yoʻq: qoʻshni binolar bilan meʼyoriy oraliq (79-band) qolmaydi.', 'B-1 nusxasiga uchastkada joy yoʻq: qoʻshni binolar bilan meʼyoriy oraliq (79-band) qolmaydi.', '3 ta nusxadan 1 tasi sigʻdi: boshqa joyda qoʻshni binolar bilan oraliq (79-band) yetmaydi.', 'B-1 nusxasi 24 m sharqqa qoʻyildi: B-9, B-10',
  'B-1 uzunligi 20 m: 3 ga boʻlinsa, har biri 6 m boʻlib qoladi (kamida 9 m kerak).', 'B-1 2 ta binoga boʻlindi, har biri 21 m, orasi 6 m: B-1, B-9', 'B-1 2 ta binoga boʻlindi, har biri 21 m: B-1, B-9', 'B-1, B-2: 2-qurilish navbatiga oʻtdi', 'B-1: B-5 ga oʻxshatildi, 9 qavat, oʻsha fasad va tom', 'B-1: 1-qavat balandligi 4,5 m',
  'K-1 da harakat boʻlagi qolmaydi. Piyoda koʻchasi qilish mumkin.', 'K-1 da hozir ham 4 ta harakat boʻlagi bor.', 'K-1 hozir ham 20 m.', 'K-1: 15 m dan 20 m ga', 'K-1: harakat boʻlaklari 2 → 4 ta, kengligi 15 → 22 m', 'K-1: velo yoʻlak (shimoliy tomonda) qoʻshildi, kengligi 15 → 17 m', 'K-1: daraxt qatori olib tashlandi, koʻcha 15 m ligicha qoldi', 'K-1: ajratuvchi yashil tasma (gʻarbiy tomonda) qoʻshildi, kengligi 15 → 17 m', 'K-1: avtobus boʻlagi (sharqiy tomonda) qoʻshildi, kengligi 15 → 18 m', 'K-1: tramvay yoʻli qoʻshildi, kengligi 15 → 21 m', 'K-1: avtoturargoh qatori eni 2,5 m, koʻcha 15 m ligicha qoldi', 'K-1: ariq olib tashlandi, kengligi 15 → 14 m', 'K-1: velo yoʻlak eni 1,5 → 2 m, kengligi 15 → 16 m', 'K-1: piyoda yoʻlagi eni 3 m, kengligi 15 → 16 m',
  'K-1 ni shimolga surishga joy yoʻq: B-4 ustiga tushadi.', 'K-1: janubga 5 m surildi', 'K-1 sharq–gʻarb yoʻnalishida: uni faqat yonga surish mumkin.', 'K-1 olib tashlandi', 'Dahalar 4 tadan 3 taga tushdi: ikki tomoni birlashdi, binolar joyida.', 'Qoʻshish: velo yoʻlak',
  'Atrofdagi bino saqlanadi, yangi binolar uni chetlab oʻtadi', 'Atrofdagi bino buziladi', 'Atrofdagi 3 ta bino buziladi', 'Atrofdagi 3 ta bino saqlanadi, yangi binolar uni chetlab oʻtadi', 'Atrofdagi bino xaritadan olib tashlandi', 'Atrofdagi 3 ta bino qaytarildi', 'Atrofdagi bino: turar joy deb belgilandi', 'Atrofdagi 3 ta bino: noturar deb belgilandi',
  'D-1: 1-qavat savdo va xizmat', 'D-1: pastki 2 qavat koʻcha tomoni savdo, hovli tomoni yordamchi xonalar', 'D-1: 4 ta bino 2 qavat balandroq', 'D-1: 4 ta bino 9 → 7 qavat', 'B-1: 9 → 7 qavat', 'D-1 tomi: quyosh paneli 40 %, yashil 30 %', 'D-1 tozalandi: 4 ta bino olib tashlandi', 'D-1 qayta joylandi: 4 → 6 ta bino, UMN 1,2 → 1,8',
  'D-1: 3 ta binoning qavati kamaydi. Qavat bilan yechilmadi: daha maydoni yoki funksiyasi oʻzgarishi kerak.', '12 / 96 kvartirada talab bajarilmaydi: 22 mart, xonada uzluksiz 2 soat. Atrof binolarisiz hisoblandi.', '12 / 96 kvartirada gʻarbga qaragan yashash xonasi bor.', '12 / 96 kvartirada 2 va 3 xonali uchun yoʻnalish talabi bajarilmaydi.',
  '4 ta bino soʻralganidan past olindi, shundan 2 tasi avvalgi qavatida qoldi', '12 emas, 9 qavat: undan balandi koʻproq chetlanish beradi.', '4 ta bino soʻralganidan past olindi: undan balandi yangi chetlanish beradi.', 'Meʼyorga sigʻadigan qavat izlanmoqda (9)', 'D-1: tuzatilmoqda', 'Koʻchaga yaqin 3 binoni ham sur',
  'Bu buyruq mavjud binoga tegishli. Avval mavjud binoni bosib turing, keyin qayta ayting.', 'Bu jumla tushunarsiz. Qisqaroq ayting: «3 m shimolga sur» yoki «saqla».', 'Boshqa 12 bino va 3 koʻcha oʻzgarmadi', 'Butun bino, 3 seksiya', 'Meʼyordan 3 ta chetlanish chiqdi', 'Bino «B-77» loyihada yoʻq. Bori: B-1, B-2', 'Hisob moduli ishga tushmadi. Sahifani yangilab koʻring.',
];
const L = () => ({ VAZIFALAR: Y.VAZIFALAR, TIPOLOGIYALAR: Y.TIPOLOGIYALAR, PROFILLAR: Y.PROFILLAR, TEKSHIRILMAYDI: [] });

describe('Buyruq matnlari tarjimasi', () => {
  it('oʻzbekcha izohlar oʻzgarmadi', async () => {
    await I.setLang('uz');
    expect(T.izohla(AMALLAR[0], L())).toBe('B-1, B-2: 9 qavatdan oshmaydi');
    expect(T.izohla({ amal: 'sur', yon: 'shimol', m: 3 }, L())).toBe('shimolga 3 m surish');
    expect(N.nomla('K-2 boʻyi')).toBe('Koʻcha 2 boʻyi');
  });
  it('ruschada har amal izohi qoldiqsiz', async () => {
    await I.setLang('ru');
    const q = AMALLAR.flatMap(a => { const s = T.izohla(a, L()); const k = Q(s); return k.length ? [`${a.amal}: ${s}`] : []; });
    expect(q).toEqual([]);
  });
  it('ruschada dvigatel xabarlari qoldiqsiz', async () => {
    await I.setLang('ru');
    expect(XABARLAR.flatMap(x => { const s = N.nomla(x); return Q(s).length ? [`${x} → ${s}`] : []; })).toEqual([]);
  });
  it('tushunilmagan buyruq xatosi: sabab savol yoki nuqta bilan tugasa ham ikki tinish belgisi yonma-yon kelmaydi', async () => {
    await I.setLang('uz');
    for (const x of ['Qaysi bino?', 'Qavat soni 1–60 boʻlsin.', 'Profil topilmadi']) expect(T.aniqEmas(x)).toBe(`Buyruqni aniq amalga aylantirib boʻlmadi: ${x.replace(/[.?]$/, '')}. Boshqacharoq yozib koʻring.`);
    await I.setLang('ru');
    expect(Q(N.nomla(T.aniqEmas('Qaysi bino yoki dahalar ekani aytilmagan')))).toEqual([]);
  });
  it('koʻcha nomi tanlangan tilda', async () => {
    await I.setLang('ru');
    expect(N.nomla('K-1')).toBe('Улица 1');
  });
});
