/** Koʻcha kartasi (ui/kochalenta.ts): oʻlchami, oʻrni va zonalarni moslash. Hisob core/profiltahrir da, uning sinovi — profiltahrir.test.ts */
import { describe, expect, it } from 'vitest';
import { lentaJoy, lentaOlcham, mosla, yopiladi, type Iz, type Quti } from '../../src/ui/kochalenta';
import type { Zona } from '../../src/core/profiltahrir';

const Q: Quti = { x0: 340, y0: 60, x1: 1380, y1: 830 }, KICHIK: Quti = { x0: 320, y0: 56, x1: 960, y1: 420 };
const tutlar = (...p: [number, number][]): Iz => ({ oq: p, tut: [...p, ...p.slice(1).map((b, i): [number, number] => [(p[i][0] + b[0]) / 2, (p[i][1] + b[1]) / 2])] });

describe('karta oʻlchami', () => {
  it('kesim masshtabda sigʻadi: 12 m ham, 60 m ham', () => {
    for (const m of [9, 12, 24, 60]) for (const q of [Q, KICHIK]) {
      const o = lentaOlcham(m, q);
      expect(o.w).toBeLessThanOrEqual(q.x1 - q.x0); expect(m * o.px + 92).toBeLessThanOrEqual(o.w + 1);
      expect(o.h).toBeLessThanOrEqual(q.y1 - q.y0);
    }
  });
});

describe('karta oʻrni', () => {
  const o = lentaOlcham(15, Q);
  const joy = (n: [number, number], iz: Iz, q = Q, k = o): ReturnType<typeof lentaJoy> & { yop: number } => { const j = lentaJoy(n, k.w, k.h, q, iz); return { ...j, yop: yopiladi(j.x, j.y, k.w, k.h, iz, j.dx, j.dy) }; };
  const ichida = (j: { x: number; y: number }, q = Q, k = o): boolean => j.x >= q.x0 && j.y >= q.y0 && j.x + k.w <= q.x1 + 1 && j.y + k.h <= q.y1 + 1;

  it('yotiq koʻcha: karta ustida, oʻq va tutqichlar ochiq, sahna surilmaydi', () => {
    const j = joy([860, 560], tutlar([500, 560], [1200, 560]));
    expect(j.yop).toBe(0); expect(j.y + o.h).toBeLessThan(560); expect(Math.hypot(j.dx, j.dy)).toBeLessThan(1); expect(ichida(j)).toBe(true);
  });
  it('tepadagi koʻcha: karta ostida', () => {
    const j = joy([860, 180], tutlar([500, 180], [1200, 180]));
    expect(j.yop).toBe(0); expect(j.y).toBeGreaterThan(180); expect(ichida(j)).toBe(true);
  });
  it('tik koʻcha: karta yonida, koʻchani yopmaydi', () => {
    for (const x of [560, 1180]) { const j = joy([x, 440], tutlar([x, 90], [x, 800])); expect(j.yop).toBe(0); expect(ichida(j)).toBe(true); expect(j.x > x || j.x + o.w < x).toBe(true); }
  });
  it('qiya va siniq koʻcha: birorta ham tutqich karta ostida qolmaydi', () => {
    for (const iz of [tutlar([420, 760], [1300, 200]), tutlar([420, 200], [860, 300], [1300, 760]), tutlar([500, 700], [860, 420], [1240, 700])]) {
      const n = iz.oq[Math.floor(iz.oq.length / 2)], j = joy([(n[0] + iz.oq[0][0]) / 2, (n[1] + iz.oq[0][1]) / 2], iz), x0 = j.x - 14, y0 = j.y - 14;
      expect(iz.tut.filter(([a, b]) => a + j.dx > x0 && a + j.dx < x0 + o.w + 28 && b + j.dy > y0 && b + j.dy < y0 + o.h + 28).length).toBe(0); expect(ichida(j)).toBe(true);
    }
  });
  it('kichik ekran: joy yetmasa sahna suriladi, bosilgan nuqta ochiq qoladi', () => {
    const k = lentaOlcham(15, KICHIK), n: [number, number] = [640, 240], j = joy(n, tutlar([400, 240], [900, 240]), KICHIK, k), y = n[1] + j.dy;
    expect(Math.abs(j.dy)).toBeGreaterThan(2); expect(y < j.y || y > j.y + k.h).toBe(true); expect(y).toBeGreaterThan(KICHIK.y0); expect(y).toBeLessThan(KICHIK.y1); expect(ichida(j, KICHIK, k)).toBe(true);
  });
  it('koʻcha ekranda koʻrinmasa ham karta boʻsh joyda turadi', () => { expect(ichida(lentaJoy(null, o.w, o.h, Q))).toBe(true); });
});

describe('zonalarni moslash', () => {
  let n = 0; const id = (): string => `y${++n}`;
  const A: Zona[] = [['piyoda', 2], ['yashil', 2], ['yol', 7], ['yashil', 2], ['piyoda', 2]] as unknown as Zona[], ids = ['a', 'b', 'c', 'd', 'e'];
  it('oʻzgarmagan roʻyxat — belgilar oʻsha', () => { expect(mosla(A, ids, A.map(e => [...e] as unknown as Zona), id)).toEqual(ids); });
  it('eni oʻzgardi — belgilar oʻsha', () => { const B = A.map(e => [...e] as unknown as Zona); B[2][1] = 9; expect(mosla(A, ids, B, id)).toEqual(ids); });
  it('oʻrtaga zona qoʻshildi — faqat u yangi', () => { const B = [A[0], ['velo', 1.5], A[1], A[2], A[3], A[4]] as unknown as Zona[], r = mosla(A, ids, B, id); expect([r[0], ...r.slice(2)]).toEqual(ids); expect(r[1]).toMatch(/^y/); });
  it('zona olib tashlandi — qolganlari joyida', () => { expect(mosla(A, ids, [A[0], A[1], A[2], A[4]], id)).toEqual(['a', 'b', 'c', 'e']); });
});
