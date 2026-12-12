/** Kvartira rejalari brauzer xotirasida (workers/plankesh.ts): yozish → oʻqish, versiya almashganda eski yozuv oʻqilmaydi, tozalash */
import { describe, it, expect } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { openPlanStore, planVer } from '../../src/workers/plankesh';

type P = { n: number } | null;
/** workerdagi kesh oʻrnida: kalit → reja; `asked` — xotira qaysi kalitlarni soʻragani */
const mem = (o: Record<string, P>) => { const asked: string[] = []; return { asked, peek: (keys: string[]): [string, P][] => { asked.push(...keys); return keys.filter(k => k in o).map(k => [k, o[k]]); } }; };
const open = (ver: string, idb: IDBFactory) => openPlanStore<P>(ver, idb, IDBKeyRange);

describe('reja xotirasi (IndexedDB)', () => {
  it('yozilgan rejalar qayta oʻqiladi; «kvartira yoʻq» (null) ham saqlanadi; loyihada faqat oxirgi hisob rejalari qoladi', async () => {
    const idb = new IDBFactory(), s = open('v1', idb);
    expect(await s.load('p1')).toEqual([]);
    await s.save('p1', ['a', 'b', 'c'], mem({ a: { n: 1 }, b: null, c: { n: 3 } }).peek);
    expect(await s.load('p1')).toEqual([['a', { n: 1 }], ['b', null], ['c', { n: 3 }]]);
    // keyingi hisob: «c» ishlatilmadi, «d» yangi — faqat yoʻq kalit soʻraladi, ortiqchasi oʻchadi
    const m2 = mem({ a: { n: 100 }, d: { n: 4 } });
    await s.save('p1', ['a', 'b', 'd'], m2.peek);
    expect(m2.asked).toEqual(['d']);
    expect(await s.load('p1')).toEqual([['a', { n: 1 }], ['b', null], ['d', { n: 4 }]]);
    // loyihalar bir-biriga aralashmaydi
    await s.save('p2', ['a', 'x'], mem({ a: { n: 7 } }).peek);
    expect(await s.load('p2')).toEqual([['a', { n: 7 }]]);
    expect(await s.load('p1')).toEqual([['a', { n: 1 }], ['b', null], ['d', { n: 4 }]]);
  });

  it('hisob kodi (versiya) oʻzgarsa eski rejalar oʻqilmaydi va keyingi yozishda oʻchiriladi', async () => {
    const idb = new IDBFactory(), s1 = open('v1', idb), s2 = open('v2', idb);
    await s1.save('p1', ['a', 'b'], mem({ a: { n: 1 }, b: { n: 2 } }).peek);
    expect(await s2.load('p1')).toEqual([]);
    await s2.save('p1', ['a'], mem({ a: { n: 10 } }).peek);
    expect(await s2.load('p1')).toEqual([['a', { n: 10 }]]);
    expect(await s1.load('p1')).toEqual([]);
  });

  it('tozalash: eng eski loyihalar va boshqa versiya yozuvlari oʻchadi', async () => {
    const idb = new IDBFactory(), s = open('v1', idb), old = open('v0', idb);
    await old.save('eski', ['a'], mem({ a: { n: 0 } }).peek);
    for (let i = 0; i < 9; i++) { await s.save(`q${i}`, [`k${i}`], mem({ [`k${i}`]: { n: i } }).peek); await new Promise(f => setTimeout(f, 3)); }
    await s.gc();
    expect(await s.load('q8')).toEqual([['k8', { n: 8 }]]);
    expect(await s.load('q1')).toEqual([['k1', { n: 1 }]]);
    expect(await s.load('q0')).toEqual([]);
    expect(await old.load('eski')).toEqual([]);
  });

  it('versiya — worker fayli imzosi; imzo yoʻq boʻlsa (dev) xotira ishlatilmaydi', () => {
    expect(planVer('/app/assets/compute.worker-xCNQCGsF.js')).toBe('xCNQCGsF');
    expect(planVer('/src/workers/compute.worker.ts')).toBe('');
  });
});
