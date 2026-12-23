import { describe, it, expect } from 'vitest';
import { compensation, classify, parseMonitoring, COMP_DEFAULT, type DemoBuilding } from '../../src/core/compensation';
import { area, type XY } from '../../src/core/geo';

describe('Koʻchirish xarajati (OʻRQ-781 / OʻRQ-1149)', () => {
  const list = [
    { id: 1, area: 120, h: 4, kind: 'house' },        // hovli, 1 qavat, 120 m²
    { id: 2, area: 400, h: 16, kind: 'apartments' },  // 5 qavat × 400 = 2000 m², netto 1600
    { id: 3, area: 100, h: 3.2, kind: 'retail' },     // noturar 100 m²
  ];
  const p = { ...COMP_DEFAULT, priceFlat: 2000, priceHouse: 1300, priceNonres: 1500, rentRate: 5, rentMonths: 24, movingPerHh: 300, profitRate: 100 };
  it('turlarga ajratish', () => {
    expect(list.map(classify)).toEqual(['hovli', 'kvartira', 'noturar']);
    expect(classify({ id: 9, area: 90, h: 4 })).toBe('hovli');
    expect(classify({ id: 9, area: 600, h: 15 })).toBe('kvartira');
  });
  it('781: 5 % bozor qiymatidan, foyda 1 yil', () => {
    const r = compensation(list, p);
    const market = 120 * 1300 + 1600 * 2000 + 100 * 1500;
    expect(r.market).toBeCloseTo(market, 3);
    expect(r.inconvenience).toBeCloseTo(market * 0.05, 3);
    expect(r.profit).toBeCloseTo(100 * 100 * 1, 3);
    expect(r.households).toBe(1 + Math.round(1600 / 60));
    expect(r.resArea).toBeCloseTo(120 + 1600, 3);
    expect(r.total).toBeCloseTo(r.market + r.inconvenience + r.rent + r.moving + r.profit, 3);
  });
  it('1149: 12 % aniqlangan kompensatsiyadan, foyda 2 yil', () => {
    const r = compensation(list, { ...p, regime: 'orq1149' });
    expect(r.profit).toBeCloseTo(100 * 100 * 2, 3);
    expect(r.inconvenience).toBeCloseTo((r.market + r.rent + r.moving + r.profit) * 0.12, 3);
  });
  it('narx kiritilmagan toifa belgilanadi', () => {
    expect(compensation(list, { ...COMP_DEFAULT }).missing).toEqual(['hovli', 'kvartira', 'noturar']);
  });
  it('monitoring CSV — oxirgi sana, butun shahar qatori', () => {
    const csv = 'sana,manba,hudud,kategoriya,api_jami,oqildi,yaroqli,median_usd_m2,p25_usd_m2,p75_usd_m2,atrof_1500m_soni,atrof_1500m_median_usd_m2\n2026-10-15,u,Toshkent,kvartira,1,1,1,1900,,,,\n2026-10-16,u,Toshkent,hovli,1,1,1,1295,,,,\n2026-10-16,u,Toshkent,kvartira,1,1,1,2071,,,,\n2026-10-16,u,tuman_204,kvartira,,1,1,2400,,,,\n';
    expect(parseMonitoring(csv)).toEqual({ date: '2026-10-16', flat: 2071, house: 1295 });
  });
});

describe('Qavati xaritada yozilmagan bino: taxminiy qavat koʻp xonadonli uy yasamaydi', () => {
  const rect = (w: number, l: number, x = 0, y = 0): XY[] => [[x, y], [x + l, y], [x + l, y + w], [x, y + w]];
  /** xaritada qavat soni yoʻq (guess): ilova izi boʻyicha 5 qavat deb taxmin qilgan */
  const b = (rings: XY[][], extra: Partial<DemoBuilding> = {}): DemoBuilding => ({ id: 1, area: area(rings[0]), h: 15, kind: 'yes', guess: true, rings, ...extra });

  it('turar uy shaklidagi (ichki kengligi 10–24 m) bino koʻp xonadonli boʻlib qoladi', () => {
    expect(classify(b([rect(14, 80)]))).toBe('kvartira');
    expect(classify(b([rect(22, 22)]))).toBe('kvartira');
  });
  it('24 m dan chuqur yoki 10 m dan ensiz dogʻ — aniqlanmagan', () => {
    expect(classify(b([rect(40, 160)]))).toBe('nomalum');
    expect(classify(b([rect(8, 60)]))).toBe('nomalum');
  });
  it('hovlili kvartal: kenglik butun kvartal emas, qanot boʻyicha oʻlchanadi', () => {
    expect(classify(b([rect(60, 60), rect(32, 32, 14, 14)]))).toBe('kvartira');
  });
  it('qavati maʼlum yoki turi «apartments» boʻlsa — shakl tekshirilmaydi', () => {
    expect(classify(b([rect(40, 160)], { guess: false }))).toBe('kvartira');
    expect(classify(b([rect(40, 160)], { kind: 'apartments' }))).toBe('kvartira');
  });
  it('kichik uy oʻzgarmaydi — hovli', () => {
    expect(classify(b([rect(10, 20)], { h: 6.5 }))).toBe('hovli');
  });
  it('hisobda: aniqlanmagan bino xonadon va narxga kirmaydi, soni va izi alohida chiqadi', () => {
    const list: DemoBuilding[] = [{ id: 1, area: 120, h: 4, kind: 'house' }, b([rect(40, 160)], { id: 2 })];
    const r = compensation(list, { ...COMP_DEFAULT, priceFlat: 2000, priceHouse: 1300, priceNonres: 1500, movingPerHh: 300 });
    expect(r.households).toBe(1); expect(r.unknown).toBe(1); expect(r.market).toBeCloseTo(120 * 1300, 3); expect(r.moving).toBe(300);
    expect(r.rows.map(x => [x.kind, x.n, x.households, Math.round(x.floorArea)])).toEqual([['hovli', 1, 1, 120], ['nomalum', 1, 0, 6400]]);
    expect(r.missing).toEqual([]); expect(r.resArea).toBeCloseTo(120, 3);
  });
});

describe('Kadastr birinchi (23.12, egasi): turar / noturar — uchastkadan', () => {
  const rect = (w: number, l: number): XY[] => [[0, 0], [l, 0], [l, w], [0, w]];
  /** 14 × 80 m, qavati taxmin (5) — shakl boʻyicha koʻp xonadonli boʻlar edi */
  const b = (extra: Partial<DemoBuilding> = {}): DemoBuilding => ({ id: 1, area: 1120, h: 15, kind: 'yes', guess: true, rings: [rect(14, 80)], ...extra });

  it('noturar uchastkadagi bino — joyida tekshiriladi, shakli yoki xaritadagi turi uy boʻlsa ham', () => {
    expect(classify(b({ kad: 'noturar' }))).toBe('tekshirish');
    expect(classify(b({ kad: 'noturar', kind: 'house' }))).toBe('tekshirish');
    expect(classify(b({ kad: 'noturar', kind: 'apartments' }))).toBe('tekshirish');
  });
  it('xaritada noturar deb yozilgan bino (maktab) — noturar, tekshirishga qoʻshilmaydi', () => {
    expect(classify(b({ kad: 'noturar', kind: 'school' }))).toBe('noturar');
  });
  it('yakka uy uchastkasi — hovli; koʻp kvartirali uy uchastkasi — koʻp xonadonli (shakli uyga oʻxshamasa ham)', () => {
    expect(classify(b({ kad: 'yakka' }))).toBe('hovli');
    expect(classify(b({ kad: 'kop', area: 6400, rings: [rect(40, 160)] }))).toBe('kvartira');
  });
  it('uchastkasi yoʻq bino — shakl qoidasi oʻzgarmaydi', () => {
    expect(classify(b())).toBe('kvartira');
    expect(classify(b({ area: 6400, rings: [rect(40, 160)] }))).toBe('nomalum');
  });
  it('kadastr hal qilgan binolar sanogʻi: xaritada noturar deb yozilgani va koʻp kvartirali yerdagi kichik iz kirmaydi', () => {
    const list = [b({ id: 1, kad: 'yakka' }), b({ id: 2, kad: 'noturar', kind: 'school' }), b({ id: 3, kad: 'kop', area: 200 }), b({ id: 4, kad: 'kop' }), b({ id: 5 })];
    expect(compensation(list, COMP_DEFAULT).byKad).toBe(2);   // 1 va 4
  });
  it('hisobda: noturar yerdagi bino xonadon va pulga kirmaydi; odam yashasa qancha boʻlishi alohida chiqadi', () => {
    const list: DemoBuilding[] = [{ id: 1, area: 120, h: 4, kind: 'house' }, b({ id: 2, kad: 'noturar' }), { id: 3, area: 100, h: 4, kind: 'yes', kad: 'noturar' }];
    const r = compensation(list, { ...COMP_DEFAULT, priceFlat: 2000, priceHouse: 1300, priceNonres: 1500, movingPerHh: 300 });
    expect(r.households).toBe(1); expect(r.check).toBe(2); expect(r.checkHh).toBe(75 + 1);
    expect(r.market).toBeCloseTo(120 * 1300, 3); expect(r.moving).toBe(300); expect(r.missing).toEqual([]); expect(r.resArea).toBeCloseTo(120, 3);
    expect(r.rows.map(x => [x.kind, x.n, x.households, Math.round(x.floorArea)])).toEqual([['hovli', 1, 1, 120], ['tekshirish', 2, 0, 1220]]);
  });
});
