/**
 * Hovlidagi ochiq (yer usti) joylar — qabul testlari (22.12.2026; egasi: «Nimalarni tuzatish kerak parkovkada?», roʻyxatdagi 3-qadam).
 * Misollar: fixtures/parkovka/hovli.json — ilovada qurilgan 26 ta haqiqiy hovli (toʻgʻri va qiyshiq uchastka; perimetr, qatorlar, minoralar).
 * Tekshiruvchi (hovli_check.ts) reja kodiga tayanmaydi.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import type { XY } from '../../src/core/geo';
import { RES30 } from '../../src/core/mlpark';
import { yardLot, type YardLot } from '../../src/core/yardlot';
import { SPARE } from '../../src/core/yardfit';
import { checkYard, hugs, kinks, type YardIn } from './hovli_check';

const Y = JSON.parse(fs.readFileSync(new URL('../fixtures/parkovka/hovli.json', import.meta.url), 'utf8')) as YardIn[];
const area = (r: XY[]) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
/** joylar hovlining koʻpi bilan 35 % ida (joyga 21,25 m²) */
const capOf = (y: YardIn) => Math.floor((area(y.A) - y.blds.reduce((t, b) => t + area(b.ring), 0)) * 0.35 / 21.25);
const plan = (y: YardIn, o: Partial<Parameters<typeof yardLot>[0]> = {}): YardLot | null => yardLot({ block: y.block, A: y.A, obs: y.blds.map(b => ({ ring: b.ring, buf: c => RES30[c] + SPARE, ...(b.pass ? { pass: true } : {}) })), mod: 'p90', want: Math.min(y.need, capOf(y)), ...o });
const all = Y.map(y => { const P = plan(y); return { y, P, bad: P ? checkYard(y, P) : { 'joy yoʻq': 'reja chiqmadi' } as Record<string, string> }; });
const fails = (k: string) => all.filter(x => x.bad[k]).map(x => `${x.y.id}: ${x.bad[k]}`);

describe('Hovlidagi ochiq joylar: 26 haqiqiy hovli', () => {
  it('hamma hovlida joy topildi', () => expect(fails('joy yoʻq')).toEqual([]));
  it('koʻchadan har joyning oldigacha 3 m yoʻl bor', () => expect(fails('yoʻl')).toEqual([]));
  it('kirish yoʻli va yoʻlaklar 5,5 m (ShNQ 2.07.06-24, 106-band)', () => expect(fails('yoʻl eni')).toEqual([]));
  it('kirish yoʻli koʻchagacha yetadi, burchakdan kamida 20 m (ShNQ 2.07.01-23, 414-band)', () => expect(fails('chiqish')).toEqual([]));
  it('10 m dan uzun boshi berk yoʻlakda aylanib olish joyi bor (SHNQ 2.05.07-24, 2-ilova, 2-rasm)', () => expect(fails('berk')).toEqual([]));
  it('joy, yoʻl va binolar ustma-ust tushmaydi', () => expect(fails('ustma-ust')).toEqual([]));
  it('joylar chekinish chizigʻi ichida, yoʻllar daha ichida', () => expect(fails('chegara')).toEqual([]));
  it('joydan binogacha 30-jadval masofasi (ShNQ 2.07.01-23, 418-band)', () => expect(fails('masofa')).toEqual([]));
  it('aytilgan son chizmadagi joylarga teng va talabdan oshmaydi', () => expect(fails('soni')).toEqual([]));
  it('joy boshiga kamida 25 m² yer (ShNQ 2.07.01-23, 413-band)', () => expect(fails('yer')).toEqual([]));
  it('oʻtish keng boʻlsa, kirish yoʻli bino devoriga yopishmaydi: orada yoʻlka uchun joy qoladi', () => expect(all.filter(x => x.P && hugs(x.y, x.P) > 0).map(x => `${x.y.id}: ${hugs(x.y, x.P!)} m`)).toEqual([]));
  it('yoʻlak davomidagi kirish yoʻli toʻgʻri: ozgina qiyshaymaydi', () => expect(all.filter(x => x.P && kinks(x.P) > 0).map(x => `${x.y.id}: ${kinks(x.P!)}`)).toEqual([]));
});

const rect = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** Yopiq perimetr 130 × 110 m: janubiy tomonda 6 m oʻtish (x = 45…51), kesh `arka` boʻlsa — ustida qavatlar bor */
const ring = (gate: 'oʻtish' | 'arka' | 'yoʻq'): YardIn => ({
  id: `perimetr-${gate}`, block: rect(0, 0, 130, 110), A: rect(5, 5, 125, 105), need: 200,
  blds: [{ ring: gate === 'yoʻq' ? rect(5, 5, 125, 19) : rect(5, 5, 45, 19) }, ...(gate === 'yoʻq' ? [] : [{ ring: rect(51, 5, 125, 19) }]), { ring: rect(5, 91, 125, 105) }, { ring: rect(5, 19, 19, 91) }, { ring: rect(111, 19, 125, 91) },
    ...(gate === 'arka' ? [{ ring: rect(45, 5, 51, 19), pass: true }] : [])],
});
describe('Kichik talab', () => {
  it('8 joy: qisqa yoʻlak koʻchadan kirish yoʻli bilan birga 10 m dan uzun boʻlsa, oxirida aylanib olish joyi bor', () => {
    const y = Y.find(x => x.id === 'q-hovli-rot25-qatorlar-v2')!, P = plan(y, { want: 8 })!; expect(P.n).toBeGreaterThanOrEqual(7); expect(checkYard(y, P)).toEqual({});
  });
});

describe('Hovliga kirish: arka va koʻcha tomoni', () => {
  it('yoʻl arka ostidan oʻtadi (ShNQ 2.08.01-24, 159-band), joylar ochiq oʻtishdagicha', () => {
    const a = ring('arka'), P = plan(a), O = plan(ring('oʻtish'))!;
    expect(P, 'reja chiqmadi').not.toBeNull(); expect(checkYard(a, P!)).toEqual({});
    expect(P!.exits.every(([x, y]) => y === 0 && x > 47 && x < 49)).toBe(true); expect(P!.n).toBe(O.n);
  });
  it('kirish yoʻq hovliga joy qoʻyilmaydi', () => expect(plan(ring('yoʻq'))).toBeNull());
  it('chiqish faqat koʻchaga qaragan qirradan', () => {
    const y = Y.find(x => x.id === 'hovli-minora')!, on = (p: XY, k: number) => { const a = y.block[k], b = y.block[(k + 1) % y.block.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / l < 0.05; };
    for (let k = 0; k < y.block.length; k++) { const P = plan(y, { street: y.block.map((_, i) => i === k) }); expect(P, `${k}-qirra`).not.toBeNull(); expect(checkYard(y, P!), `${k}-qirra`).toEqual({}); expect(P!.exits.every(p => on(p, k)), `${k}-qirra: ${JSON.stringify(P!.exits)}`).toBe(true); }
    expect(plan(y, { street: y.block.map(() => false) })).toBeNull();
  });
});

describe('Qiya va parallel joylar', () => {
  // bir tomonlama harakat: boʻlak 5,0 / 4,5 / 3,5 m, shuning uchun yoʻl eni ham shuncha tekshiriladi
  for (const [mod, w] of [['p60', 4.9], ['p45', 4.4], ['par', 3.4]] as const) it(`${mod}: perimetr, qator va minorali hovlilarda reja toza`, () => {
    const some = Y.filter((_, i) => i % 5 === 0), got = some.map(y => ({ y, P: plan(y, { mod }) })).filter(x => x.P);
    expect(got.length).toBe(some.length); expect(got.map(x => [x.y.id, checkYard(x.y, x.P!, w)]).filter(x => Object.keys(x[1]).length)).toEqual([]);
  }, 60000);
});
