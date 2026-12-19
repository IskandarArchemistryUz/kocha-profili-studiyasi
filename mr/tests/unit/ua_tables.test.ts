/**
 * Ukraina DBN jadvallari (norms/ua-tables.ts) birlik sinovlari.
 * Tashqi fayllarni oʻqimaydi (CI muhitida ua-dbn-txt yoʻq) — faqat koʻchirilgan konstantalar va yordamchilarni tekshiradi.
 */
import { describe, it, expect } from 'vitest';
import {
  UA_STREETS_51,
  UA_STREET_FOOTNOTES,
  UA_GREEN_82,
  UA_GREEN_CLAUSE_822_NOTE,
  UA_SCALES_COMPLEX_51,
  UA_SCALES_GENPLAN_61,
  UA_SCALES_DPT_71,
  UA_SCALES_EP_G2,
  UA_SCALES,
  UNSURE,
  uaStreet,
  uaGreen,
  uaGreenMin,
  uaScales,
  type UaScaleSettlement,
  type UaTableSrc,
} from '../../src/norms/ua-tables';

const ASCII_KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function expectValidSrc(src: UaTableSrc) {
  expect(src.doc.trim().length).toBeGreaterThan(0);
  expect(src.clause.trim().length).toBeGreaterThan(0);
  expect(src.file.endsWith('.txt')).toBe(true);
  expect(Number.isInteger(src.line)).toBe(true);
  expect(src.line).toBeGreaterThan(0);
}

describe('ua-tables: strukturaviy yaxlitlik, id takrorlanmasligi va manba (src)', () => {
  it('barcha jadvallardagi id lar noyob va ascii-kebab formatida', () => {
    const allRows = [...UA_STREETS_51, ...UA_GREEN_82, ...UA_SCALES];
    const seen = new Set<string>();
    for (const r of allRows) {
      expect(r.id).toMatch(ASCII_KEBAB);
      expect(seen.has(r.id), `takrorlangan id: ${r.id}`).toBe(false);
      seen.add(r.id);
      expect(r.name.trim().length).toBeGreaterThan(0);
      expectValidSrc(r.src);
    }
    expect(UA_SCALES.length).toBe(
      UA_SCALES_COMPLEX_51.length + UA_SCALES_GENPLAN_61.length + UA_SCALES_DPT_71.length + UA_SCALES_EP_G2.length,
    );
  });

  it('barcha izohlar va UNSURE yozuvlari musbat satr raqamli src ga ega va null kataklarga aniq mos', () => {
    for (const fn of UA_STREET_FOOTNOTES) expectValidSrc(fn.src);
    expectValidSrc(UA_GREEN_CLAUSE_822_NOTE.src);
    expect(UNSURE.length).toBeGreaterThan(0);

    const scaleById = new Map(UA_SCALES.map(r => [r.id, r]));
    const unsureKeys = new Set<string>();

    for (const u of UNSURE) {
      expectValidSrc(u.src);
      expect(u.reason.trim().length).toBeGreaterThan(10);
      expect(u.rawLines.length).toBeGreaterThan(0);
      const row = scaleById.get(u.rowId);
      expect(row, `UNSURE row topilmadi: ${u.rowId}`).toBeDefined();
      const settlement = u.field.replace(/^bySettlement\./, '') as UaScaleSettlement;
      expect(row!.bySettlement[settlement]).toBeNull();
      const k = `${u.rowId}:${settlement}`;
      expect(unsureKeys.has(k), `UNSURE takrorlangan: ${k}`).toBe(false);
      unsureKeys.add(k);
    }

    // Har bir UA_SCALES null katagi UNSURE roʻyxatida qayd etilgan boʻlishi shart
    for (const row of UA_SCALES) {
      for (const [st, cell] of Object.entries(row.bySettlement)) {
        if (cell === null) {
          expect(unsureKeys.has(`${row.id}:${st}`), `UNSURE da yoʻq null katak: ${row.id}:${st}`).toBe(true);
        }
      }
    }
  });
});

describe('1. ДБН В.2.3-5:2018, табл. 5.1 — koʻcha va yoʻllar (kamida 8 qiymat tekshiruvi)', () => {
  it('barcha aholi punkti guruhlari va asosiy qiymatlar matnga mos', () => {
    expect(UA_STREETS_51.length).toBe(15);

    const mdFast = uaStreet('najkrupnishi-mag-doroga-bezpererv')!;
    expect(mdFast.speedKmh).toBe(100);
    expect(mdFast.laneWidthM).toBe(3.75);
    expect(mdFast.lanes).toEqual([4, 6, 8]);
    expect(mdFast.maxGradePermille).toBe(40);
    expect(mdFast.minSidewalkM).toBe(1.0);
    expect(mdFast.sidewalkTechnical).toBe(true);
    expect(mdFast.src.line).toBe(907);

    const mdReg = uaStreet('najkrupnishi-mag-doroga-regul')!;
    expect(mdReg.speedKmh).toBe(60);
    expect(mdReg.laneWidthM).toBe(3.75);
    expect(mdReg.maxGradePermille).toBe(60);
    expect(mdReg.sidewalkTechnical).toBe(true);

    const mvFast = uaStreet('najkrupnishi-mag-vulytsya-zagalnomiska-bezpererv')!;
    expect(mvFast.speedKmh).toBe(80);
    expect(mvFast.laneWidthM).toBe(3.5);
    expect(mvFast.maxGradePermille).toBe(50);
    expect(mvFast.minSidewalkM).toBe(3.0);
    expect(mvFast.minSidewalkRepairM).toBe(1.0);

    const mvRegBig = uaStreet('najkrupnishi-mag-vulytsya-zagalnomiska-regul')!;
    expect(mvRegBig.lanes).toEqual([4, 6, 8]);
    expect(mvRegBig.minLanesRepair).toBe(2);
    expect(mvRegBig.footnotes).toContain('clause-5.1.2');

    const velykiReg = uaStreet('velyki-mag-vulytsya-zagalnomiska-regul')!;
    expect(velykiReg.lanes).toEqual([2, 4, 6]);
    expect(velykiReg.minSidewalkM).toBe(3.0);

    const smallRayon = uaStreet('seredni-mali-mag-vulytsya-rayonna')!;
    expect(smallRayon.lanes).toEqual([2, 4]);
    expect(smallRayon.minSidewalkM).toBe(1.5);

    const zhytlova = uaStreet('local-zhytlova')!;
    expect(zhytlova.speedKmh).toBe(50);
    expect(zhytlova.laneWidthM).toBe(3.0);
    expect(zhytlova.lanes).toEqual([2, 4]);
    expect(zhytlova.maxGradePermille).toBe(70);
    expect(zhytlova.minSidewalkM).toBe(1.5);
    expect(zhytlova.oneWayLanesAllowed).toBe(true);

    const proizd1 = uaStreet('local-proizd-parkova-1lane')!;
    expect(proizd1.speedKmh).toBe(30);
    expect(proizd1.laneWidthM).toBe(4.0);
    expect(proizd1.lanes).toEqual([1]);
    expect(proizd1.maxGradePermille).toBe(80);

    const gosp = uaStreet('local-gospodarska')!;
    expect(gosp.laneWidthM).toBe(4.5);
    expect(gosp.minSidewalkM).toBeNull();

    const ped = uaStreet('local-pishokhidna')!;
    expect(ped.speedKmh).toBeNull();
    expect(ped.laneWidthM).toBe(1.8);
    expect(ped.lanes).toBeNull();
    expect(ped.maxGradePermille).toBeNull();
    expect(ped.minSidewalkM).toBeNull();
  });
});

describe('2. ДБН Б.2.2-12:2019 (Зміна № 1), табл. 8.2 — koʻkalamzorlashtirish (kamida 8 qiymat)', () => {
  it('umumiy va cheklangan foydalanish hududlari qiymatlari matnga mos', () => {
    expect(UA_GREEN_82.length).toBe(21);
    expect(uaGreenMin('park-miskyy')).toBe(65);
    expect(uaGreenMin('park-rayonnyy')).toBe(60);
    expect(uaGreenMin('sady-skvery')).toBe(75);
    expect(uaGreenMin('miski-lisoparky')).toBe(80);
    expect(uaGreenMin('spec-park-sportyvni')).toBe(15);
    expect(uaGreenMin('spec-park-botanichni')).toBe(55);
    expect(uaGreenMin('golf-polya')).toBe(75);
    expect(uaGreenMin('zhytlova-gromadska-zabudova')).toBe(25);
    expect(uaGreenMin('dilyanka-doshkilna-osvita')).toBe(45);
    expect(uaGreenMin('dilyanka-insha-osvita')).toBe(50);
    expect(uaGreenMin('dilyanka-okhorona-zdorovya')).toBe(55);
    expect(uaGreenMin('dilyanka-kurortno-rekreatsiyna')).toBe(60);

    const live = uaGreen('zhytlova-gromadska-zabudova')!;
    expect(live.src.line).toBe(3807);
    expect(UA_GREEN_CLAUSE_822_NOTE.increaseMinPct).toBe(15);
  });
});

describe('3. ДБН Б.1.1-14:2021, табл. 5.1, 6.1, 7.1 — shaharsozlik hujjatlari masshtablari', () => {
  it('табл. 5.1 (kompleks reja) — kamida 8 qiymat tekshiruvi', () => {
    expect(UA_SCALES_COMPLEX_51.length).toBe(16);
    expect(uaScales('complex-plan', 'community-gt-50km2')!.length).toBe(16);

    const r1 = uaScales('complex-plan', 'community-gt-50km2', 'cp-roztashuvannya-gromady')!;
    expect(r1.cell?.arbitrary).toBe(true);

    expect(uaScales('complex-plan', 'community-gt-50km2', 'cp-suchasne-vykorystannya')!.scales).toEqual([10000, 25000]);
    expect(uaScales('complex-plan', 'community-lt-50km2', 'cp-suchasne-vykorystannya')!.scales).toEqual([5000, 10000]);
    expect(uaScales('complex-plan', 'community-gt-50km2', 'cp-proektnyy-plan')!.scales).toEqual([10000, 25000]);
    expect(uaScales('complex-plan', 'community-lt-50km2', 'cp-landshaftnyy-plan')!.scales).toEqual([5000, 10000]);
    expect(uaScales('complex-plan', 'community-gt-50km2', 'cp-itz-cz-myrnyy')!.cell?.ref).toBe('ДБН Б.1.1-5 та ДБН В.1.2-4');
    expect(uaScales('complex-plan', 'community-lt-50km2', 'cp-inshi-skhemy')!.cell?.arbitrary).toBe(true);
    expect(uaScales('complex-plan', 'community-gt-50km2', 'cp-land-zbirnyy-plan')!.scales).toEqual([10000]);
    expect(uaScales('complex-plan', 'community-lt-50km2', 'cp-land-obmezhennya')!.scales).toEqual([5000, 10000]);
  });

  it('табл. 6.1 (bosh reja) — kamida 8 qiymat va noaniq kataklar null ekani tekshiruvi', () => {
    expect(UA_SCALES_GENPLAN_61.length).toBe(16);
    expect(uaScales('general-plan', 'urban-ge-250k', 'gp-roztashuvannya-np')!.scales).toEqual([50000, 25000]);
    expect(uaScales('general-plan', 'urban-50k-250k', 'gp-roztashuvannya-np')!.scales).toEqual([25000, 10000]);
    expect(uaScales('general-plan', 'urban-lt-50k', 'gp-roztashuvannya-np')!.scales).toEqual([10000, 5000]);
    expect(uaScales('general-plan', 'rural', 'gp-roztashuvannya-np')!.cell?.arbitrary).toBe(true);

    expect(uaScales('general-plan', 'urban-ge-250k', 'gp-proektnyy-plan')!.scales).toEqual([10000]);
    expect(uaScales('general-plan', 'urban-50k-250k', 'gp-proektnyy-plan')!.scales).toEqual([10000, 5000]);
    expect(uaScales('general-plan', 'urban-lt-50k', 'gp-proektnyy-plan')!.scales).toEqual([5000, 2000]);
    expect(uaScales('general-plan', 'rural', 'gp-proektnyy-plan')!.scales).toEqual([5000, 2000]);

    // Землевпорядна частина: 1- va 2-ustunlar noaniq (null), 3- va 4-ustunlar aniq 1:2000
    expect(uaScales('general-plan', 'urban-ge-250k', 'gp-land-zbirnyy-plan')!.cell).toBeNull();
    expect(uaScales('general-plan', 'urban-50k-250k', 'gp-land-zbirnyy-plan')!.cell).toBeNull();
    expect(uaScales('general-plan', 'urban-lt-50k', 'gp-land-zbirnyy-plan')!.scales).toEqual([2000]);
    expect(uaScales('general-plan', 'rural', 'gp-land-obmezhennya')!.scales).toEqual([2000]);
  });

  it('табл. 7.1 (DPT) — kamida 8 qiymat va siljigan/boʻsh qatorlar null ekani tekshiruvi', () => {
    expect(UA_SCALES_DPT_71.length).toBe(16);
    expect(uaScales('dpt', 'urban', 'dpt-roztashuvannya-terytorii')!.scales).toEqual([5000, 10000]);
    expect(uaScales('dpt', 'rural', 'dpt-roztashuvannya-terytorii')!.scales).toEqual([2000, 5000, 10000]);
    expect(uaScales('dpt', 'urban', 'dpt-proektnyy-plan')!.scales).toEqual([2000, 1000]);
    expect(uaScales('dpt', 'rural', 'dpt-proektnyy-plan')!.scales).toEqual([500, 1000, 2000]);
    expect(uaScales('dpt', 'urban', 'dpt-funktsionalne-zonuvannya')!.scales).toEqual([2000, 1000]);
    expect(uaScales('dpt', 'rural', 'dpt-transportna-mobilnist')!.scales).toEqual([500, 1000, 2000]);
    expect(uaScales('dpt', 'urban', 'dpt-itz-cz-myrnyy')!.cell?.ref).toBe('ДБН Б.1.1-5 та ДБН В.1.2-4');
    expect(uaScales('dpt', 'urban', 'dpt-land-sformovani-dilyanky')!.scales).toEqual([2000, 1000]);
    expect(uaScales('dpt', 'rural', 'dpt-land-obmezhennya')!.scales).toEqual([500, 1000, 2000]);

    // PDF da boʻsh/siljigan qatorlar null va UNSURE da
    expect(uaScales('dpt', 'urban', 'dpt-plan-chervonykh-liniy')!.cell).toBeNull();
    expect(uaScales('dpt', 'rural', 'dpt-poperechni-profili')!.cell).toBeNull();
    expect(uaScales('dpt', 'urban', 'dpt-inshi-skhemy')!.cell).toBeNull();
    expect(uaScales('dpt', 'rural', 'dpt-land-suchasne-vykorystannya')!.cell).toBeNull();
  });
});

describe('4. ДБН А.2.2-3:2014, додаток Г, п. Г.2 — ЕП masshtablari', () => {
  it('vaziyat rejasi va bosh reja sxemasi masshtablari matnga mos', () => {
    expect(UA_SCALES_EP_G2.length).toBe(2);
    const sit = uaScales('ep', 'any', 'ep-sytuatsiynyy-plan')!;
    expect(sit.scales).toEqual([2000, 5000, 10000]);
    expect(sit.src.line).toBe(1267);

    const gp = uaScales('ep', 'any', 'ep-skhema-genplanu')!;
    expect(gp.scales).toEqual([500, 1000]);
    expect(gp.src.line).toBe(1269);

    expect(uaScales('ep', 'any')!.length).toBe(2);
  });
});

describe('yordamchi funksiyalar nomaʼlum qiymatlar uchun null qaytaradi', () => {
  it('uaStreet, uaGreen, uaGreenMin va uaScales nomaʼlum kirishda null', () => {
    expect(uaStreet('noma-lum-kocha')).toBeNull();
    expect(uaStreet('')).toBeNull();
    expect(uaGreen('noma-lum-yashil')).toBeNull();
    expect(uaGreenMin('noma-lum-yashil')).toBeNull();
    expect(uaGreenMin('')).toBeNull();

    expect(uaScales('noma-lum-doc', 'urban')).toBeNull();
    expect(uaScales('dpt', 'community-gt-50km2')).toBeNull();
    expect(uaScales('complex-plan', 'rural')).toBeNull();
    expect(uaScales('ep', 'urban')).toBeNull();
    expect(uaScales('dpt', 'urban', 'noma-lum-varaq')).toBeNull();
    expect(uaScales('ep', 'any', 'noma-lum-varaq')).toBeNull();
  });
});
