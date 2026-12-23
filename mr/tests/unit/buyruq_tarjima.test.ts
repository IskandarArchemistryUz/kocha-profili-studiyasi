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
  it('koʻcha nomi tanlangan tilda', async () => {
    await I.setLang('ru');
    expect(N.nomla('K-1')).toBe('Улица 1');
  });
});
