import { describe, expect, it } from 'vitest';
import { boylab, ichida, marsh, maydonSon, oyKun, quyosh, quyoshli, silliq, sodda, tarmoqQur, tolqin, ufq, ulan, uzunlik, yaqin, yetgan, yuz, type Bino, type Tekis, type Xizmat } from '../../src/joyshunos/qurilma/hisob';
import type { Joy } from '../../src/joyshunos/qurilma/manba';

/* 23.12 — Joyshunos telefon va planshet hisobi: toʻrlar, yurish toʻlqini, yangi yoʻl, quyosh soati, qalam bilan maydon. */
type R = { cls: string; pts: [number, number][] };
/** «U» shaklidagi koʻcha: (0,0) dan (1000,0) ga yurish uchun aylanib oʻtiladi */
const U: R[] = [{ cls: 'residential', pts: [[0, 0], [0, 600]] }, { cls: 'residential', pts: [[0, 600], [1000, 600]] }, { cls: 'residential', pts: [[1000, 600], [1000, 0]] }];
const uy = (N: ReturnType<typeof tarmoqQur>, x: number, y: number, o: number): Bino => ({ r: [x - 5, y - 5, x + 5, y - 5, x + 5, y + 5, x - 5, y + 5], h: 9, x, y, a: 100, o, s: ulan(N.N, x, y, 120) });
const maktab = (N: ReturnType<typeof tarmoqQur>): Xizmat => ({ k: 'maktab', n: '12-maktab', x: 1010, y: 0, s: ulan(N.N, 1010, 0, 120) });

describe('yurish toʻlqini', () => {
  const T = tarmoqQur(U), B = [uy(T, 10, 300, 40), uy(T, 990, 100, 60)], W = tolqin(T, B, [maktab(T)], 0, 0)!;
  it('masofa koʻcha boʻylab, havodan emas', () => { const q = yaqin(W, 'maktab')!; expect(q.d).toBeGreaterThan(2195); expect(q.d).toBeLessThan(2225); });
  it('vaqt oshsa odam qoʻshiladi, kamaymaydi', () => { expect(yetgan(W, 200).odam).toBe(0); expect(yetgan(W, 400).odam).toBe(40); expect(yetgan(W, 3000).odam).toBe(100); });
  it('marshrut uzunligi vaqt hisobi bilan bir xil', () => { const q = yaqin(W, 'maktab')!, m = marsh(T.N, W, q.a); expect(Math.abs(m.u - q.d)).toBeLessThan(3); expect(uzunlik(m.p)).toBeCloseTo(m.u, 3); });
  it('yangi yoʻl yoʻlni qisqartiradi, hech kimga uzoqlashtirmaydi', () => {
    const Y = tarmoqQur(U, [[0, 5, 1000, 5]], T.asl), b = [uy(Y, 10, 300, 40), uy(Y, 990, 100, 60)], w = tolqin(Y, b, [maktab(Y)], 0, 0)!; expect(yaqin(w, 'maktab')!.d).toBeLessThan(1050);
    for (const [i, z] of [[0, B[0]], [1, B[1]]] as const) expect(w.uy.find(q => q.b === b[i])!.d).toBeLessThanOrEqual(W.uy.find(q => q.b === z)!.d + 6);
  });
  it('koʻchasiz joyda toʻlqin yoʻq', () => { expect(tolqin(T, B, [], 9000, 9000)).toBeNull(); });
});

describe('quyosh', () => {
  const Q = quyosh([69.28, 41.31]);
  it('yoz kuni qish kunidan uzun, ochiq dalada 14–15,5 va 8,5–9,8 soat', () => { const y = quyoshli(Q, null, 173).s, q = quyoshli(Q, null, 356).s; expect(y).toBeGreaterThan(13.5); expect(y).toBeLessThan(15.6); expect(q).toBeGreaterThan(8.3); expect(q).toBeLessThan(9.9); });
  it('janubdagi baland bino quyoshni kamaytiradi, shimoldagisi qishda taʼsir qilmaydi', () => {
    const b = (y: number): Bino => ({ r: [-40, y - 8, 40, y - 8, 40, y + 8, -40, y + 8], h: 50, x: 0, y, a: 1280, o: 0, s: null }), ochiq = quyoshli(Q, ufq(0, 0, []), 356).s; const tomonlar = [quyoshli(Q, ufq(0, 0, [b(-30)]), 356).s, quyoshli(Q, ufq(0, 0, [b(30)]), 356).s].sort((x, y) => x - y);
    expect(tomonlar[0]).toBeLessThan(ochiq - 2); expect(tomonlar[1]).toBeGreaterThan(ochiq - .3);
  });
  it('yil kuni', () => { expect(oyKun(356)).toEqual([12, 22]); expect(oyKun(81)).toEqual([3, 22]); expect(oyKun(173)).toEqual([6, 22]); });
});

describe('qalam', () => {
  it('toʻgʻri chiziqdagi ortiqcha nuqtalar olinadi, burchak qoladi', () => { expect(sodda([[0, 0], [50, .5], [100, 0], [100, 60], [100, 120]], 2)).toEqual([[0, 0], [100, 0], [100, 120]]); });
  it('chiziq boʻylab nuqta', () => { const g = boylab([0, 0, 100, 0, 100, 100]); expect(g(0)).toEqual([0, 0]); expect(g(.5)[0]).toBeCloseTo(100); expect(g(.75)[1]).toBeCloseTo(50); expect(g(1)[1]).toBeCloseTo(100); });
  it('maydon ichidagi sonlar faqat bor maʼlumotdan', () => {
    const T = tarmoqQur(U), J = { B: [uy(T, 10, 300, 40), uy(T, 990, 100, 60)], qosh: [], T, lst: null, demS: null, shv: null } as unknown as Joy, p: Tekis = [-100, 200, 100, 200, 100, 400, -100, 400], M = maydonSon(J, p, 2025);
    expect(M.ga).toBeCloseTo(4); expect(M.bino).toBe(1); expect(M.odam).toBe(40); expect(M.ulush).toBeCloseTo(100 / 40000); expect(M.issiq).toBeNull(); expect(M.dB).toBeNull(); expect(M.z0).toBeNull();
    expect(Math.abs(yuz(p))).toBe(40000); expect(ichida(p, 0, 300)).toBe(true); expect(silliq(.5)).toBe(.5);
  });
});
