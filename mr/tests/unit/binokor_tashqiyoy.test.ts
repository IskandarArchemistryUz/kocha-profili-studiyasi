/* Egilgan tashqi devor: doira va oval bino, yoy tomonlar (tashqiyoy.js: TSD, amal: tashqi) */
import { expect, it, describe } from 'vitest';
// @ts-ignore
import { yukla } from './binokor/yukla.mjs';

const J = yukla();
/* Bino 18 × 12 m, oʻqlar 0/6/12/18 va 0/6/12 m, hovli tepada (y = 0), koʻcha pastda (y = 12000). Markazi 9000, 6000 */
J(`var K = {
  bosh: () => OQ.yasa({}),
  op: (S, ...L) => L.reduce((T, o) => BP.apply(T, Object.assign({ l: 'L2' }, o)), S),
  t: (S, f, l = 'L2') => S.M.el.find(e => e.id === S.fas[f].walls[l]),
  dv: S => S.M.el.filter(e => e.cat === 'wall' && e.level === 'L2' && !/^[TF]400$/.test(e.type)),
  xona: S => BP.xonalar(S.M, 'L2').map(r => Math.round(r.net * 10) / 10).sort((a, b) => a - b),
  kontur: S => { const A = analyze(BP.expand(S, { q: 2 })); return A.levels.L2.rooms.map(r => Math.round(r.net * 10) / 10).sort((a, b) => a - b); },
  xato: f => { try { f(); return ''; } catch (e) { return e.message; } },
  doira: { a: 'tashqi', t: 'doira' }, oval: { a: 'tashqi', t: 'oval' }, togri: { a: 'tashqi', t: 'togri' },
  tik: { a: 'devor+', p: [6000, 0], r: [6000, 12000], erkin: 1 } };`);
const R = (kod: string) => JSON.parse(J(`JSON.stringify((() => { ${kod} })())`));
const yaqin = (a: number, b: number, d: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(d);
const RD = Math.hypot(18000, 12000) / 2; // toʻrt burchakdan oʻtgan aylana

describe('doira bino', () => {
  it('toʻrt tomoni bitta aylanada, oʻqlari joyida', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira), q = TSD.shakl(S); return { q, oq: S.oq.x.map(o => o[1]), P: ['L1', 'L2'].flatMap(l => ['K', 'O', 'H', 'C'].map(f => { const m = resolve(S.M, K.t(S, f, l).arc); return Math.hypot(m.x - 9000, m.y - 6000); })) }`);
    expect(x.q.t).toBe('doira');
    yaqin(x.q.d, 2 * RD + 400, 2);
    expect(x.oq).toEqual([0, 6000, 12000, 18000]);
    expect(x.P).toHaveLength(8);
    x.P.forEach((r: number) => yaqin(r, RD, 1));
  });
  it('xona maydoni aylana maydoniga teng', () => {
    const m2 = Math.PI * (RD - 200) ** 2 / 1e6, x = R(`const S = K.op(K.bosh(), K.doira); return [K.xona(S), K.kontur(S)]`);
    expect(x[0]).toHaveLength(1);
    yaqin(x[0][0], m2, m2 * .01);
    expect(x[1]).toHaveLength(1);
    yaqin(x[1][0], m2, m2 * .03); // har oraliq tekis, shuning uchun biroz kichikroq
  });
  it('tashqi diametri yozilsa, oʻqlar nisbati bilan kattalashadi, markazi joyida', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira, { a: 'tashqi', t: 'doira', d: 26000 }); return { q: TSD.shakl(S), B: BP.bino(S) }`);
    yaqin(x.q.d, 26000, 3);
    yaqin(x.q.c[0], 9000, 2); yaqin(x.q.c[1], 6000, 2);
    yaqin((x.B.xr - x.B.xl) / (x.B.yh - x.B.yl), 1.5, .002);
  });
  it('markazi va diametri bilan chizilsa, bino oʻsha joyga koʻchadi', () => {
    const x = R(`const S = K.op(K.bosh(), { a: 'tashqi', t: 'doira', c: [10000, 7000], d: 24000 }); return TSD.shakl(S)`);
    yaqin(x.d, 24000, 3); yaqin(x.c[0], 10000, 2); yaqin(x.c[1], 7000, 2);
  });
  it('oʻq oraligʻi oʻzgarsa ham doira doiraligicha qoladi', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira, { a: 'oq', t: 'x', i: 1, v: 8000 }); return TSD.shakl(S)`);
    expect(x.t).toBe('doira');
    yaqin(x.d, Math.hypot(20000, 12000) + 400, 3);
  });
  it('yana toʻrtburchak boʻlsa, avvalgi holiga qaytadi', () => {
    expect(R(`const S = K.op(K.bosh(), K.tik), T = K.op(S, K.doira, K.togri); return [JSON.stringify(T.M.el.filter(e => e.cat === 'wall')) === JSON.stringify(S.M.el.filter(e => e.cat === 'wall')), TSD.bor(T)]`)).toEqual([true, false]);
  });
});

describe('oval bino', () => {
  it('yoylar burchakda silliq ulanadi, eni va boʻyi yoziladi', () => {
    const x = R(`const S = K.op(K.bosh(), K.oval), y = f => { const q = YOY.shakl(S.M, K.t(S, f)); return Math.asin(q.k / 2 / q.R); }; return { q: TSD.shakl(S), b: y('K') + y('O'), T: TSD.shakl(K.op(S, { a: 'tashqi', t: 'oval', eni: 30000, boyi: 20000 })) }`);
    expect(x.q.t).toBe('oval');
    expect(x.q.eni).toBeGreaterThan(x.q.boyi);
    yaqin(x.b, Math.PI / 2, .002);
    yaqin(x.T.eni, 30000, 5); yaqin(x.T.boyi, 20000, 5);
  });
  it('xonasi yopiq va oʻlchamiga mos', () => {
    const x = R(`const S = K.op(K.bosh(), K.oval); return [TSD.shakl(S), K.xona(S)]`);
    expect(x[1]).toHaveLength(1);
    yaqin(x[1][0], Math.PI * (x[0].eni / 2 - 400) * (x[0].boyi / 2 - 400) / 1e6, 12);
  });
});

describe('bitta tomon yoy', () => {
  it('tashqariga va ichkariga egiladi, qolgan tomonlari toʻgʻri', () => {
    const x = R(`const S = K.op(K.bosh(), { a: 'tashqi', f: 'K', h: 2500 }), T = K.op(S, { a: 'tashqi', f: 'H', h: -1500 }); return { s: TSD.shakl(T), a: ['K', 'O', 'H', 'C'].map(f => !!K.t(T, f).arc), m: ['K', 'H'].map(f => resolve(T.M, K.t(T, f).arc).y), x: [K.xona(K.bosh()), K.xona(S), K.xona(T)].map(q => q[0]) }`);
    expect(x.s.t).toBe('yoy');
    expect(x.a).toEqual([true, false, true, false]);
    expect(x.m).toEqual([14500, 1500]);
    expect(x.x[1]).toBeGreaterThan(x.x[0] + 25);
    expect(x.x[2]).toBeLessThan(x.x[1] - 14);
  });
  it('koʻrsatkich bilan yoki radiusi bilan ham beriladi, nol boʻlsa toʻgʻrilanadi', () => {
    const x = R(`const S = K.op(K.bosh(), { a: 'tashqi', f: 'K', m: [7000, 14000] }), T = K.op(S, { a: 'tashqi', f: 'K', R: 15000 }); return [TSD.egi(S, 'K').h, YOY.shakl(T.M, K.t(T, 'K')).R, TSD.bor(K.op(T, { a: 'tashqi', f: 'K', h: 0 }))]`);
    yaqin(x[0], 2000, 5); yaqin(x[1], 15000, 5); expect(x[2]).toBe(false);
  });
  it('chegaradan oshgani sababi bilan rad etiladi', () => {
    const x = R(`const S = K.bosh(), t = (f, h) => K.xato(() => K.op(S, { a: 'tashqi', f, h })); return [t('K', 9500), t('K', -7500), t('O', -4000), K.xato(() => K.op(S, { a: 'tashqi', t: 'doira', d: 6000 }))]`);
    expect(x[0]).toBe('Yoy yarim aylanadan oshmaydi: shu tomonda koʻpi bilan 9 m chiqadi');
    expect(x[1]).toBe('Bino bu yerda juda tor qoladi: kamida 5 m boʻlsin');
    expect(x[2]).toBe('Burchak juda oʻtkir chiqadi: egilishini kamaytiring');
    expect(x[3]).toMatch(/kamida/);
  });
});

describe('ichki devorlar', () => {
  it('yangi konturgacha uzayadi, xonalar boʻlinib qoladi', () => {
    const x = R(`const S = K.op(K.bosh(), K.tik, K.doira), g = BP.pos(S.M, K.dv(S)[0]); return { r: [g.a, g.b].map(p => Math.hypot(p.x - 9000, p.y - 6000)), x: [g.a.x, g.b.x], n: [K.xona(S), K.kontur(S)] }`);
    x.r.forEach((r: number) => yaqin(r, RD, 30));
    expect(x.x).toEqual([6000, 6000]);
    expect(x.n[0]).toHaveLength(2); expect(x.n[1]).toHaveLength(2);
    yaqin(x.n[0][0] / x.n[1][0], 1, .04);
  });
  it('eshigi oʻrnida qoladi', () => {
    const x = R(`let S = K.op(K.bosh(), K.tik); S = K.op(S, { a: 'eshik+', id: K.dv(S)[0].id, s: 3000 }); const e = T => { const d = T.M.el.find(q => q.cat === 'door' && q.level === 'L2'); return YOY.joyi(T.M, BP.devor(T, d.host), d.s).p.y; }; return [e(S), e(K.op(S, K.doira)), e(K.op(S, { a: 'tashqi', f: 'H', h: -1000 }))]`);
    yaqin(x[0], x[1], 2); yaqin(x[0], x[2], 2);
  });
  it('kontur ichkariga egilsa, qisqaradi; tashqarida qoladigan devor bilan rad etiladi', () => {
    const x = R(`const S = K.op(K.bosh(), K.tik), T = K.op(S, { a: 'tashqi', f: 'K', h: -2000 }), g = BP.pos(T.M, K.dv(T)[0]); return [Math.max(g.a.y, g.b.y), K.kontur(T).length, K.xato(() => K.op(K.bosh(), { a: 'devor+', p: [4000, 11000], r: [14000, 11000], erkin: 1 }, { a: 'tashqi', f: 'K', h: -3000 }))]`);
    expect(x[0]).toBeLessThan(10700); expect(x[0]).toBeGreaterThan(9900);
    expect(x[1]).toBe(2);
    expect(x[2]).toBe('Bu yerda ichki devor tashqarida qoladi: avval uni suring');
  });
  it('yangi devor egri tashqi devorgacha chiziladi', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira), q = OQ.tort(S, 'L2', [9000, 6000], [9000, -4000], { px: 20 }), t = OQ.tort(S, 'L2', [9000, -4700], [15000, -3000], { px: 20 }), T = K.op(S, { a: 'devor+', p: q.a, r: q.b, erkin: 1 }, { a: 'devor+', p: [2000, 14000], r: [16000, 14000], erkin: 1 }); return { q, n: K.xona(T), k: K.kontur(T), d: K.dv(T).length, ich: [OQ.binoda(S, 9000, -4000), OQ.binoda(S, 0, -2000)] }`);
    yaqin(x.q.b[1], 6000 - RD, 30); expect(x.q.ulB).toBe(true);
    expect(x.ich).toEqual([true, false]);
    expect(x.d).toBe(2);
    expect(x.n).toHaveLength(2); expect(x.k).toHaveLength(2);
  });
  it('doira ichidagi yoy va doira devor ham joyida qoladi', () => {
    const x = R(`const S = K.op(K.bosh(), { a: 'devor+', c: [9000, 6000], d: [2500, 2500] }, { a: 'devor+', p: [4000, 0], r: [10000, 0], m: [7000, 2500], erkin: 1 }, K.doira); return [K.xona(S).length, K.kontur(S).length]`);
    expect(x).toEqual([3, 3]);
  });
});

describe('fasad va konstruksiya', () => {
  it('derazalar yoy boʻylab turadi, har oraliq tekis', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira), X = BP.expand(S, { q: 2 }), A = analyze(X), W = A.levels.L2.walls.filter(g => /400$/.test(g.w.type)); return { w: X.el.filter(e => e.cat === 'window').length, w0: BP.expand(K.bosh(), { q: 2 }).el.filter(e => e.cat === 'window').length, r: W.flatMap(g => [g.a, g.b]).map(p => Math.hypot(p.x - 9000, p.y - 6000)), y: A.levels.L2.openings.filter(o => o.bad).length }`);
    expect(x.w).toBeGreaterThan(x.w0);
    expect(x.y).toBe(0);
    x.r.forEach((r: number) => yaqin(r, RD, 3));
  });
  it('ichkariga egilgan tomonda arkada ustuni paydo boʻlmaydi', () => {
    expect(R(`const S = K.op(K.bosh(), { a: 'tashqi', f: 'H', h: -2000 }), X = BP.expand(S, { q: 1 }); return X.el.filter(e => /_ab?\\d/.test(e.id)).length`)).toBe(0);
  });
  it('ustunlar bino ichida turadi', () => {
    const x = R(`return [K.doira, { a: 'tashqi', f: 'H', h: -2000 }, { a: 'tashqi', f: 'K', h: 3000 }].map(o => { const S = K.op(K.bosh(), o), U = OQ.ustunJoy(S).concat(BP.expand(S, { q: 2 }).el.filter(e => e.cat === 'column').map(e => resolve(S.M, e.p))); return [U.length > 8, U.filter(p => !OQ.binoda(S, p.x, p.y, 60)).length]; })`);
    x.forEach((q: [boolean, number]) => expect(q).toEqual([true, 0]));
  });
});

describe('boshqa shakllar bilan', () => {
  it('L, qiya yoki egilgan bino avval toʻgʻrilanadi va aksincha', () => {
    const x = R(`return [{ a: 'burchak', t: 'O' }, { a: 'qiya', t: 'KO', x: 4000, y: 5000 }, { a: 'yoy', t: 'yoy' }].map(o => { const A = K.op(K.bosh(), o, K.doira), B = K.op(K.bosh(), K.doira, o); return [TSD.shakl(A).t, LSH.bor(A) || QSH.bor(A) || EG.bor(A), TSD.bor(B)]; })`);
    x.forEach((q: unknown[]) => expect(q).toEqual(['doira', false, false]));
  });
  it('pogʻonali yoki qismli binoda sababi aytiladi', () => {
    expect(R(`const S = K.op(K.bosh(), { a: 'chekin', t: 'penthaus' }); return K.xato(() => K.op(S, K.doira))`)).toMatch(/^Avval pogʻona/);
    expect(R(`return K.xato(() => K.op(K.bosh(), K.doira, { a: 'chekin', t: 'penthaus' }))`)).toMatch(/tashqi devori egilgan/i);
  });
  it('amal bayoni foydalanuvchiga tushunarli', () => {
    expect(R(`const S = K.bosh(), b = (S, o) => BP.soz(S, o, BP.apply(S, o)); return [b(S, K.doira), b(S, K.oval), b(S, { a: 'tashqi', f: 'K', h: 2000 }), b(K.op(S, K.doira), K.togri)]`)).toEqual(['Bino doira shaklida', 'Bino oval shaklida', 'Koʻcha fasadi yoy boʻlib egildi', 'Tashqi devorlar yana toʻgʻri']);
  });
});

describe('butun binoning oʻlchami', () => {
  const uz = (kod: string) => R(`const S = K.op(K.bosh(), ${kod}); return { q: TSD.shakl(S), B: BP.bino(S) }`);
  it('doira yozilgan uzunlikdagi diametrga oʻtadi', () => {
    const x = uz(`K.doira, { a: 'uzunlik', t: 'x', v: 26000 }`);
    expect(x.q.t).toBe('doira');
    yaqin(x.q.d, 26000, 3);
  });
  it('ovalda faqat shu yoʻnalish oʻzgaradi', () => {
    const x = uz(`{ a: 'tashqi', t: 'oval', eni: 26000, boyi: 16000 }, { a: 'uzunlik', t: 'y', v: 18000 }`);
    expect(x.q.t).toBe('oval');
    yaqin(x.q.eni, 26000, 30);
    yaqin(x.q.boyi, 18000, 30);
  });
  it('yoy tomonli binoda chetki oʻq suriladi, egilishi oʻzgarmaydi', () => {
    const x = uz(`{ a: 'tashqi', f: 'K', h: 2400 }, { a: 'uzunlik', t: 'y', v: 15000 }`);
    yaqin(x.B.yh - x.B.yl, 15000, 1);
    yaqin(x.q.h.K, 2400, 20);
  });
});

describe('rejada chizish va tortish', () => {
  const o = `{ px: 20 }`;
  it('doira markazidan tortiladi yoki radiusi yoziladi', () => {
    const x = R(`const S = K.bosh(), b = TSD.boshla(S, 'doira', { x: 9100, y: 6050 }, ${o}); return { b, a: TSD.qur(S, b, { x: 9000, y: 16040 }, ${o}), y: TSD.qur(S, b, { x: 9000, y: 9000 }, { px: 20, son: [12500] }) }`);
    expect([x.b.tur, x.b.x, x.b.y]).toEqual(['doira', 9000, 6000]); // markaziga yaqin bosilsa, unga yopishadi
    expect(x.a.op).toEqual({ a: 'tashqi', t: 'doira', c: [9000, 6000], d: 20000 });
    expect(x.y.op.d).toBe(25000);
  });
  it('oval eni va boʻyi bilan chiziladi', () => {
    const x = R(`const S = K.bosh(), b = TSD.boshla(S, 'oval', { x: 9000, y: 6000 }, ${o}); return TSD.qur(S, b, { x: 22000, y: 14000 }, ${o})`);
    expect([x.op.eni, x.op.boyi, x.matn]).toEqual([26000, 16000, '26 × 16 m']);
  });
  it('yoy: eng yaqin tomon koʻrsatkichdan oʻtadigan qilib egiladi, radiusi ham yoziladi', () => {
    const x = R(`const S = K.bosh(), b = TSD.boshla(S, 'yoy', { x: 9000, y: 11800 }, ${o}), P = TSD.qur(S, b, { x: 9000, y: 14500 }, ${o}); return { b: [b.tur, b.f], op: P.op, r: TSD.qur(S, b, { x: 9000, y: 14500 }, { px: 20, son: [15000] }).op, h: TSD.egi(K.op(S, P.op), 'K').h }`);
    expect(x.b).toEqual(['tomon', 'K']);
    expect(x.op).toEqual({ a: 'tashqi', f: 'K', h: 2500 });
    yaqin(x.h, 2500, 1);
    expect(x.r).toEqual({ a: 'tashqi', f: 'K', R: 15000, z: 1 });
  });
  it('toʻgʻri chiziq ikki tomonni tutashtirsa, burchak qiya kesiladi; egilgan tomon bosilsa, toʻgʻrilanadi', () => {
    const x = R(`const S = K.bosh(), b = TSD.boshla(S, 'togri', { x: 14000, y: 12000 }, ${o}), y = K.op(S, { a: 'tashqi', f: 'K', h: 2400 }), c = TSD.boshla(y, 'togri', { x: 9000, y: 14400 }, ${o}); return { b: b.tur, op: TSD.qur(S, b, { x: 18000, y: 9000 }, ${o}).op, c: c.tur, t: TSD.bor(K.op(y, TSD.qur(y, c, { x: 9000, y: 14400 }, ${o}).op)) }`);
    expect(x.b).toBe('kesik');
    expect(x.op).toEqual({ a: 'qiya', t: 'KO', x: 4000, y: 3000 });
    expect([x.c, x.t]).toEqual(['togrila', false]);
  });
  it('tomonning oʻrtasidan tortiladi: doira butunlay kattalashadi, yoy egiladi', () => {
    const x = R(`const S = K.bosh(), D = K.op(S, K.doira); return { d: TSD.tort(D, 'K', { x: 9000, y: 18800 }, ${o}), y: TSD.tort(S, 'O', { x: 20000, y: 6000 }, ${o}) }`);
    expect(x.d.op).toEqual({ a: 'tashqi', t: 'doira', d: 26000 });
    expect(x.y.op).toEqual({ a: 'tashqi', f: 'O', h: 2000 });
  });
  it('yoziladigan oʻlchamlari oʻz amalini beradi', () => {
    const x = R(`const S = K.bosh(), y = K.op(S, { a: 'tashqi', f: 'K', h: -2000 }); return [TSD.olch(K.op(S, K.doira), 'K'), TSD.olch(y, 'K')].map(L => L.map(r => [r.n, r.v, r.T[0].op]))`);
    expect(x[0]).toEqual([['Radiusi', Math.round(RD + 200), { a: 'tashqi', t: 'doira' }]]);
    expect(x[1].map((r: any) => r[0])).toEqual(['Radiusi', 'Ichkariga egilishi']);
    expect(x[1][1][1]).toBe(2000);
  });
});

describe('kesimda', () => {
  it('chegarasi yoylari bilan birga', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira); return [KS.chet(S, 'x'), KS.chet(S, 'y')]`);
    yaqin(x[0][0], 9000 - RD, 60); yaqin(x[0][1], 9000 + RD, 60);
    yaqin(x[1][0], 6000 - RD, 60); yaqin(x[1][1], 6000 + RD, 60);
  });
  it('kesilgan joyining eni shu yerdagi vatar', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira); return [TSD.boylab(S, 'x', 9000), TSD.boylab(S, 'x', 15000), TSD.boylab(S, 'x', 60000)]`), v = Math.sqrt(RD * RD - 36e6);
    yaqin(x[0][1] - x[0][0], 2 * RD, 60);
    yaqin(x[1][1] - x[1][0], 2 * v, 80);
    expect(x[2]).toBeNull();
  });
});

describe('tomi', () => {
  const tom = (kod: string) => R(`const S = K.op(K.bosh(), ${kod}), X = QB.tom(S).P.flatMap(f => f.P); return { t: TM.tomi(S).t, el: TM.el(S).length, tash: X.filter(([x, z, y]) => !TSD.ichida(S, x, y, 700)).length, el2: TM.el(S).filter(e => TM.sabab(Object.assign({}, S, { tom: Object.assign({}, S.tom, { el: S.tom.el.filter(q => q !== e) }) }), e)).length }`);
  it('tekis, foydalaniladigan va bogʻ tom konturdan chiqmaydi', () => {
    for (const s of [`K.doira`, `K.oval`, `{ a: 'tashqi', f: 'K', h: 2400 }`, `{ a: 'tashqi', f: 'K', h: -3400 }`]) for (const t of ['tekis', 'teras', 'bog']) {
      const x = tom(`${s}, { a: 'tom', t: '${t}' }`);
      expect([s, t, x.t, x.tash, x.el2]).toEqual([s, t, t, 0, 0]);
      if (t !== 'tekis') expect(x.el).toBeGreaterThan(3);
    }
  });
  it('avval qoʻyilgan jihoz tashqarida qolmaydi', () => {
    const x = tom(`{ a: 'tom', t: 'bog' }, { a: 'tashqi', f: 'K', h: -3400 }`);
    expect([x.t, x.tash, x.el2]).toEqual(['bog', 0, 0]);
  });
  it('keng karniz ham egiladi', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira, { a: 'tom', t: 'tekis', p: { kar: 1200 } }); return Math.max(...QB.tom(S).P.flatMap(f => f.P).map(([x, z, y]) => Math.hypot(x - 9000, y - 6000)))`);
    yaqin(x, RD + 200 + 1200, 120);
  });
  it('nishabli tom hali yoʻq: sababi aytiladi, avvalgisi tekis tomga almashadi', () => {
    expect(R(`return K.xato(() => K.op(K.bosh(), K.doira, { a: 'tom', t: 'nishab' }))`)).toMatch(/nishabli tom hali/i);
    const x = R(`const S = K.op(K.bosh(), { a: 'tom', t: 'nishab' }), T = K.op(S, K.doira); return { t: TM.tomi(T).t, s: BP.soz(S, K.doira, T) }`);
    expect(x).toEqual({ t: 'tekis', s: 'Bino doira shaklida, tomi tekis boʻldi' });
  });
});

describe('bir shakldan ikkinchisiga', () => {
  it('doira ustidan oval, oval ustidan doira chizilsa, aytilgan oʻlchamda chiqadi', () => {
    const x = R(`const q = S => { const t = TSD.shakl(S); return [t.t, Math.round(t.eni), Math.round(t.boyi)]; }, O = { a: 'tashqi', t: 'oval', eni: 30000, boyi: 20000 }, D = { a: 'tashqi', t: 'doira', d: 24000 }; return [q(K.op(K.bosh(), K.doira, O)), q(K.op(K.bosh(), K.oval, D)), q(K.op(K.bosh(), O, D, O)), q(K.op(K.bosh(), { a: 'tashqi', f: 'K', h: 2000 }, O))]`);
    [['oval', 30000, 20000], ['doira', 24000, 24000], ['oval', 30000, 20000], ['oval', 30000, 20000]].forEach(([t, a, b], i) => { expect(x[i][0]).toBe(t); yaqin(x[i][1], a as number, 5); yaqin(x[i][2], b as number, 5); });
  });
});

describe('balkon egilgan devorda', () => {
  // balkon plitasining rejadagi burchaklari dunyo koordinatasida
  const B = (ops: string) => R(`const S = K.op(K.bosh(), ${ops}, { a: 'katak', f: 'K', q: [2, 5], k: 'balkon' }), L = QB.kataklar(S, 'K', 3); return L.map(c => ({ lodj: !!c.lodj, d: c.bal && c.bal.d, P: QB.balChet(c, 3).map(([t, v]) => { const p = QB.dun(c.I, t, v); return [p.x, p.y]; }) }))`);
  it('doira binoda har balkon oʻz oraligʻi oldida, devordan tashqarida turadi', () => {
    const x = B('K.doira'), r = (p: number[]) => Math.hypot(p[0] - 9000, p[1] - 6000);
    expect(x.length).toBeGreaterThan(5);
    x.forEach((c: any) => {
      expect(c.lodj).toBe(false);
      expect(c.d).toBe(1200);
      expect(Math.min(...c.P.map(r))).toBeGreaterThan(RD - 60);
      expect(Math.max(...c.P.map(r))).toBeGreaterThan(RD + 1200);
      expect(Math.max(...c.P.map(r))).toBeLessThan(RD + 200 + 1200 + 150);
    });
  });
  it('ichkariga egilgan devorda lodjiyaga aylanib qolmaydi, qoʻshnisiga kirmaydi', () => {
    const x = B(`{ a: 'tashqi', f: 'K', h: -2000 }`);
    x.forEach((c: any) => { expect(c.lodj).toBe(false); expect(c.P).toHaveLength(4); });
    for (let i = 1; i < x.length; i++) { const [a, b] = [x[i - 1].P, x[i].P]; expect(a[3][0]).toBeLessThan(b[0][0]); expect(a[2][0]).toBeLessThan(b[1][0]); } // ichki va tashqi burchaklari
  });
  it('rejada ham yonma-yon balkonlar oraliqsiz uchrashadi', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira, { a: 'katak', f: 'K', q: [2, 5], k: 'balkon' }, { a: 'xos', f: 'K', q: [2, 5], p: { be: 'tola' } }), X = BP.expand(S, { q: 3 }), A = analyze(X); return balcGeom(X, A, 'L3').map(B => ({ k: B.e.key, P: B.poly.map(p => [p.x, p.y]) })).sort((a, b) => a.k < b.k ? -1 : 1)`);
    expect(x.length).toBeGreaterThan(5);
    for (let i = 1; i < x.length; i++) { const a = x[i - 1].P, b = x[i].P; const d = Math.min(...a.slice(2).flatMap((p: number[]) => b.slice(2).map((q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1])))); expect(d).toBeLessThan(5); }
  });
  it('butun oraliqli balkonlar burchakda tutashib, uzluksiz chiziq beradi', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira, { a: 'katak', f: 'K', q: [2, 5], k: 'balkon' }, { a: 'xos', f: 'K', q: [2, 5], p: { be: 'tola' } }), L = QB.kataklar(S, 'K', 3); return L.map(c => QB.balChet(c, 3).map(([t, v]) => { const p = QB.dun(c.I, t, v); return [p.x, p.y]; }))`);
    for (let i = 1; i < x.length; i++) { const a = x[i - 1][2], b = x[i][1]; expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(3); }
  });
});

describe('tayyor fasad', () => {
  const uf = `{ a: 'fasadT', r: { uslub: 'artdeko' } }`;
  it('egilgan devorga hali qoʻyilmaydi, sababi aytiladi', () => {
    expect(R(`return K.xato(() => K.op(K.bosh(), K.doira, ${uf}))`)).toMatch(/tayyor fasad egilgan devorda hali ishlamaydi/i);
    expect(R(`return K.xato(() => K.op(K.bosh(), ${uf}, K.doira))`)).toMatch(/^Avval tayyor fasadni oddiysiga qaytaring/);
  });
  it('deraza, balkon va vitrina har oraliqqa alohida qoʻyiladi', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira, { a: 'katak', f: 'K', q: [2, 5], o: [2, 2], k: 'balkon' }, { a: 'katak', f: 'K', q: [1, 1], o: [3, 3], k: 'vitrina' }), k = (l, q, o) => { const I = BP.fasInfo(S, 'K', l); return BP.katak(S, I, q, I.bays.find(b => b.o === o)).k; }; return [k('L2', 3, 2), k('L1', 1, 3)]`);
    expect(x).toEqual(['balkon', 'vitrina']);
  });
  it('vitrina va keng deraza egilgan devorning har oraligʻiga sigʻadi, qoʻshni boʻlakka kirib ketmaydi', () => {
    const N = (ops: string) => R(`const S = K.op(K.bosh(), { a: 'katak', f: 'K', q: [1, 1], k: 'vitrina' }, { a: 'olcham', f: 'O', q: [2, 5], k: 'deraza', w: 2500 }, ${ops}), X = BP.expand(S, {}); return analyze(X).checks.filter(c => /^O[1-9]$/.test(c.id) && c.status === 'FAIL').map(c => c.msg)`);
    expect(N('K.doira')).toEqual([]); expect(N('K.oval')).toEqual([]);
    expect(N(`{ a: 'tashqi', f: 'K', h: -2200 }, { a: 'tashqi', f: 'O', h: 2200 }`)).toEqual([]);
  });
});

describe('zinaxona yorugʻligi (339-band)', () => {
  J(`K.zina = S => { const X = BP.expand(S, {}); return BP.tekshir(S, X, analyze(X)).map(x => x.matn).filter(m => /zina: deraza/.test(m)); };
    K.zinali = () => K.op(K.bosh(), { a: 'zina+', t: 'ikki', x: 9000, y: 3000 });`);
  it('zinaxona bir necha tomonga qarasa, derazalari qoʻshib hisoblanadi: bitta tomoni berk boʻlsa ham yorugʻ', () => {
    expect(R(`return K.zina(K.op(K.zinali(), { a: 'katak', f: 'O', q: [2, 5], k: 'devor' }))`)).toEqual([]);
    expect(R(`const S = ['K', 'O', 'H', 'C'].reduce((T, f) => K.op(T, { a: 'katak', f, q: [2, 5], k: 'balkon' }, { a: 'xos', f, q: [2, 5], p: { be: 'tola', bt: 'shisha' } }), K.zinali()); return K.zina(K.op(S, { a: 'tashqi', f: 'O', h: 4500 }, { a: 'tashqi', f: 'C', h: 4500 }))`)).toEqual([]);
  });
  it('alohida zinaxona faqat hovliga qarasa va u yer berk boʻlsa, ogohlantirish qoladi', () => {
    const N = `K.op(K.zinali(), { a: 'devor+', p: [6000, 0], r: [6000, 6000], erkin: 1 }, { a: 'devor+', p: [12000, 0], r: [12000, 6000], erkin: 1 }, { a: 'devor+', p: [6000, 6000], r: [12000, 6000], erkin: 1 })`;
    expect(R(`return K.zina(${N})`)).toEqual([]);
    expect(R(`return K.zina(K.op(${N}, { a: 'katak', f: 'H', q: [2, 5], k: 'devor' }))`)).toEqual(['2–5-qavat, zina: deraza yoʻq']);
  });
});
