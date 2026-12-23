/** 22.12 («Mijozga taqdimot», 2-bosqich): derazaga quyosh tushadigan vaqt Labning oʻz insolyatsiya hisobidan (core/apartments windowSun), soat va fasl yorugʻligi */
import { describe, expect, it } from 'vitest';
import { windowSun } from '../../src/core/apartments';
import { daySteps } from '../../src/core/sun';
import { FASLLAR, nurga, ODATIY, Quyosh, soat, yoruglik, yozuvga, type Fasl } from '../../src/taqdimot/quyosh';
import { derazalar, devorlar, loyiha, och, prizmalar } from './taq_bino';
import type { XY } from '../../src/core/geo';

const KUN: Record<Fasl, [number, number]> = { qish: [12, 22], bahor: [3, 22], yoz: [6, 22] };
const jami = (l: [number, number][]) => l.reduce((s, [a, b]) => s + b - a, 0) / 60;

describe('Derazaga quyosh tushadigan vaqt', () => {
  it.each(['etalon-yt', 'etalon-mu', 'sintetik-4bino'])('%s: Labdagi «Derazalar insolyatsiyasi» hisobi bilan bir xil', f => {
    const d = och(f), D = derazalar(d), P = prizmalar(d), Q = new Quyosh(d.origin, P), dev = devorlar(d); let soni = 0, tushadi = 0;
    for (let i = 0; i < dev.length; i += Math.ceil(dev.length / 40)) {
      const v = dev[i], m: XY = [(v.a[0] + v.b[0]) / 2, (v.a[1] + v.b[1]) / 2], q = 1 + i % d.buildings.find(b => b.id === v.bino)!.floors, o = D.yaqin(v.bino, q, m, v.n); if (!o) continue;
      const az = (Math.atan2(o.n[0], o.n[1]) * 180 / Math.PI + 360) % 360, p: XY = [o.p[0] + o.n[0] * 0.3, o.p[1] + o.n[1] * 0.3];
      for (const fasl of FASLLAR) {
        const [oy, kun] = KUN[fasl], lab = windowSun([p], [o.p[2] + 1.2], [az], P, daySteps(2026, oy, kun, d.origin[1], d.origin[0], 10, 3)).total[0], l = Q.oraliqlar(o, fasl); soni++; if (lab > 0) tushadi++;
        expect(jami(l), `${v.bino}, ${q}-qavat, ${fasl}`).toBeCloseTo(lab, 3); l.forEach(([a, b], k) => { expect(b).toBeGreaterThan(a); if (k) expect(a).toBeGreaterThan(l[k - 1][1]); });
      }
    }
    expect(soni).toBeGreaterThan(30); expect(tushadi).toBeGreaterThan(soni / 3); expect(tushadi).toBeLessThan(soni);
  }, 30_000);
  it('ochiq joyda: janubiy derazaga qishda kun boʻyi, yozda faqat tushga yaqin; shimoliy derazaga qishda tushmaydi, yozda erta va kech tushadi', () => {
    const d = loyiha({ id: 'a', r: [[0, 0], [20, 0], [20, 10], [0, 10]], floors: 7 }), D = derazalar(d), Q = new Quyosh(d.origin, prizmalar(d)), jan = D.yaqin('a', 4, [10, 0], [0, -1])!, shim = D.yaqin('a', 4, [10, 10], [0, 1])!;
    expect(jami(Q.oraliqlar(jan, 'qish'))).toBeGreaterThan(8); const [[a, b], ...yana] = Q.oraliqlar(jan, 'yoz'); expect(yana).toEqual([]); expect(b - a).toBeLessThan(9 * 60); expect((a + b) / 2 / 60).toBeCloseTo(12.4, 0);
    expect(Q.oraliqlar(shim, 'qish')).toEqual([]); expect(Q.oraliqlar(shim, 'yoz')).toHaveLength(2);
    // birinchi ochilganda soat — eng uzun quyoshli paytning oʻrtasi; quyosh tushmaydigan derazada — 12:00
    const t = Q.boshi(jan, 'bahor'), eng = Q.oraliqlar(jan, 'bahor').sort((p, q) => q[1] - q[0] - p[1] + p[0])[0]; expect(Math.abs(t - (eng[0] + eng[1]) / 2)).toBeLessThanOrEqual(3); expect(t % 5).toBe(0); expect(Q.boshi(shim, 'qish')).toBe(720);
  });
});

describe('Quyosh vaqtining yozuvi', () => {
  it('hisobning bir qadamlik (10 daqiqa) uzilishi aytilmaydi, uzunrogʻi aytiladi', () => {
    expect(yozuvga([[750, 1080], [1090, 1160]])).toEqual([[750, 1160]]); expect(yozuvga([[400, 500], [510, 600], [610, 700]])).toEqual([[400, 700]]);
    const l: [number, number][] = [[400, 500], [520, 600]]; expect(yozuvga(l)).toEqual(l); expect(l).toEqual([[400, 500], [520, 600]]); expect(yozuvga([])).toEqual([]);
  });
});

describe('Soat va fasl', () => {
  const T = new Quyosh([69.28, 41.3], []);
  it('kun uzunligi faslga mos, slayder oraligʻi hamma faslda bir xil va kunni toʻliq qoplaydi', () => {
    const k = FASLLAR.map(f => T.kun(f)), uz = k.map(([a, b]) => (b - a) / 60); expect(uz[0]).toBeCloseTo(9.2, 0); expect(uz[1]).toBeCloseTo(12.1, 0); expect(uz[2]).toBeCloseTo(15.1, 0);
    for (const [a, b] of k) { expect(a).toBeGreaterThanOrEqual(T.dan); expect(b + 30).toBeLessThanOrEqual(T.gacha); } expect([T.dan % 30, T.gacha % 30]).toEqual([0, 0]); expect(T.gacha - T.dan).toBeLessThan(18 * 60);
    expect(T.joyi('bahor', 750).alt).toBeCloseTo(90 - 41.3 + 0.4, 0); expect(T.joyi('yoz', 750).alt - T.joyi('qish', 750).alt).toBeCloseTo(46.9, 0);
  });
  it('janubiy yarimsharda qish — iyun, yoz — dekabr', () => { const J = new Quyosh([28.05, -26.2], []); expect(J.joyi('yoz', 720).alt).toBeGreaterThan(75); expect(J.joyi('qish', 720).alt).toBeLessThan(45); expect([J.sana('qish'), J.sana('yoz')]).toEqual([T.sana('yoz'), T.sana('qish')]); });
  it('soat odatdagidek yoziladi', () => { expect([390, 845, 720, 1439.6].map(soat)).toEqual(['6:30', '14:05', '12:00', '0:00']); });
});

describe('Quyosh yorugʻligi', () => {
  it('boshqa koʻrinishlarda yorugʻlik avvalgidek: janubi-gʻarbdan, 42°', () => {
    const v = nurga(42, 225); expect(v.distanceTo(ODATIY)).toBeLessThan(1e-9); expect([v.x < 0, v.y, v.z > 0]).toEqual([true, expect.closeTo(0.669, 3), true]);   // sahnada x — sharq, z — janub
    const q = yoruglik(ODATIY); expect([q.kuch, q.osmon, q.rang.getHexString(), q.tun]).toEqual([expect.closeTo(1.9, 6), expect.closeTo(2.05, 6), 'fff9ef', 0]);
  });
  it('ufqqa yaqin quyosh iliq va kuchsiz, botgach soya yoʻq va oqshom tushadi', () => {
    const past = yoruglik(nurga(6, 260)), kech = yoruglik(nurga(-8, 280)); expect(past.kuch).toBeGreaterThan(0); expect(past.kuch).toBeLessThan(1.9); expect(past.rang.b).toBeLessThan(past.rang.r * 0.8); expect(past.tun).toBeLessThan(0.05);
    expect([kech.kuch, kech.tun]).toEqual([0, 1]); expect(kech.osmon).toBeGreaterThan(1);
  });
});
