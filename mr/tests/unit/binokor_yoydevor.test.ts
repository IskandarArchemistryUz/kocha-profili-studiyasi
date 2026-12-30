/* Yoy, doira va oval ichki devor (yoydevor.js: YOY, oqlar.js: devor+, devorU, eshik+) */
import { expect, it, describe } from 'vitest';
// @ts-ignore
import { yukla } from './binokor/yukla.mjs';

const J = yukla();
/* Bino 18 × 12 m, oʻqlar 0/6/12/18 va 0/6/12 m, hovli tepada (y = 0), koʻcha pastda (y = 12000) */
J(`var K = {
  bosh: () => OQ.yasa({}),
  dv: S => S.M.el.filter(e => e.cat === 'wall' && e.level === 'L2' && !/^[TF]400$/.test(e.type)),
  xona: S => BP.xonalar(S.M, 'L2').map(r => Math.round(r.net * 10) / 10).sort((a, b) => a - b),
  op: (S, ...L) => L.reduce((T, o) => BP.apply(T, Object.assign({ l: 'L2' }, o)), S),
  yoy: { a: 'devor+', p: [4000, 0], r: [10000, 0], m: [7000, 3000], erkin: 1 },
  doira: { a: 'devor+', c: [9000, 6000], d: [2500, 2500] },
  oval: { a: 'devor+', c: [9000, 6000], d: [3000, 2000] },
  sh: (S, i = 0) => YOY.shakl(S.M, K.dv(S)[i]),
  eshik: S => S.M.el.filter(e => e.cat === 'door' && e.level === 'L2'),
  xato: f => { try { f(); return ''; } catch (e) { return e.message; } } };`);
const R = (kod: string) => JSON.parse(J(`JSON.stringify((() => { ${kod} })())`));
const yaqin = (a: number, b: number, d: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(d);

describe('yoy devor', () => {
  it('uchlari va oʻrtasidan bitta devor chiqadi, xonani ajratadi', () => {
    const x = R(`const S = K.op(K.bosh(), K.yoy); return { n: K.dv(S).length, q: K.sh(S), x: K.xona(S) }`);
    expect(x.n).toBe(1);
    expect(x.q.t).toBe('yoy');
    yaqin(x.q.R, 3000, 2);
    // yarim doira: π·3²/2 = 14,1 m², devor yarmi (6 sm) va tashqi devor (20 sm) ichkaridan oladi
    expect(x.x).toHaveLength(2);
    expect(x.x[0]).toBeGreaterThan(11.3);
    expect(x.x[0]).toBeLessThan(13);
  });
  it('1-qavat reja umumiy boʻlsa, unda ham chiziladi', () => {
    const n = R(`const S = K.op(K.bosh(), K.yoy, K.doira); return ['L1', 'L2'].map(l => S.M.el.filter(e => e.level === l && e.arc).length)`);
    expect(n[0]).toBe(n[1]);
  });
  it('egilmagan yoy oddiy toʻgʻri devor boʻladi', () => {
    const x = R(`const S = K.op(K.bosh(), { a: 'devor+', p: [9000, 0], r: [9000, 12000], m: [9010, 6000], erkin: 1 }); return { arc: !!K.dv(S)[0].arc, x: K.xona(S).length }`);
    expect(x).toEqual({ arc: false, x: 2 });
  });
  it('binodan chiqadigan yoy chizilmaydi', () => {
    expect(R(`return K.xato(() => K.op(K.bosh(), { a: 'devor+', p: [4000, 0], r: [10000, 0], m: [7000, -2000], erkin: 1 }))`)).toBe('Devor bino ichida chiziladi');
  });
  it('radiusi yozilsa, uchlari joyida qoladi', () => {
    const x = R(`let S = K.op(K.bosh(), K.yoy); const id = K.dv(S)[0].id; S = K.op(S, { a: 'devorU', id, R: 4000 }); return { q: K.sh(S), id: K.dv(S)[0].id === id }`);
    yaqin(x.q.R, 4000, 3);
    expect([x.q.a.x, x.q.b.x]).toEqual([4000, 10000]);
    expect(x.id).toBe(true);
    expect(R(`const S = K.op(K.bosh(), K.yoy); return K.xato(() => K.op(S, { a: 'devorU', id: K.dv(S)[0].id, R: 1000 }))`)).toBe('Bu yoyning radiusi kamida 3 m boʻladi');
  });
  it('oʻrtasidan tortib egilishi, uchidan tortib joyi oʻzgaradi', () => {
    const x = R(`const S = K.op(K.bosh(), K.yoy), id = K.dv(S)[0].id; return [K.op(S, { a: 'devorU', id, m: [7000, 1500] }), K.op(S, { a: 'devorU', id, uch: 1, p: [12000, 0] })].map(T => K.sh(T))`);
    yaqin(Math.abs(x[0].h), 1500, 2);
    expect(x[1].b.x).toBe(12000);
    yaqin(Math.abs(x[1].h) / x[1].k, .5, .01);
  });
  it('qiya va toʻgʻri devor yoyga borib toʻxtaydi', () => {
    const t = R(`const S = K.op(K.bosh(), K.yoy); return OQ.tort(S, 'L2', [7000, 12000], [7000, 3300], { px: 30 })`);
    expect(t.ulB).toBe(true);
    yaqin(t.b[1], 3000, 12);
  });
});

describe('doira va oval', () => {
  it('doira: yopiq xona, markazi va radiusi oʻlchanadi', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira); return { q: K.sh(S), x: K.xona(S), yoy: new Set(K.dv(S).map(w => w.yoy)).size }`);
    expect(x.q).toMatchObject({ t: 'doira', c: [9000, 6000], r: [2500, 2500] });
    yaqin(x.x[0], Math.PI * 2.44 ** 2, .2);
    expect(x.yoy).toBe(1);
  });
  it('oval: eni va boʻyi', () => {
    const x = R(`const S = K.op(K.bosh(), K.oval); return { q: K.sh(S), x: K.xona(S) }`);
    expect(x.q).toMatchObject({ t: 'oval', c: [9000, 6000], r: [3000, 2000] });
    yaqin(x.x[0], Math.PI * 2.94 * 1.94, .3);
  });
  it('tashqarisidagi xona maydoniga doira kirmaydi', () => {
    const x = R(`return K.xona(K.op(K.bosh(), K.doira))`);
    const butun = R(`return K.xona(K.bosh())`)[0];
    yaqin(x[1], butun - Math.PI * 2.56 ** 2, .3);
  });
  it('markazi, radiusi, eni va boʻyi oʻzgaradi, raqamlari joyida qoladi', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira), id = K.dv(S)[2].id, ids = K.dv(S).map(w => w.id).join();
      return [{ c: [7000, 5000] }, { R: 3000 }, { eni: 6000 }, { boy: 4000 }].map(o => { const T = K.op(S, Object.assign({ a: 'devorU', id }, o)); return { q: K.sh(T), ok: K.dv(T).map(w => w.id).join() === ids }; })`);
    expect(x.map((z: any) => [z.q.t, z.q.c, z.q.r])).toEqual([['doira', [7000, 5000], [2500, 2500]], ['doira', [9000, 6000], [3000, 3000]], ['oval', [9000, 6000], [3000, 2500]], ['oval', [9000, 6000], [2500, 2000]]]);
    expect(x.every((z: any) => z.ok)).toBe(true);
  });
  it('bitta boʻlagi oʻchirilsa, hammasi eshigi bilan ketadi', () => {
    const x = R(`let S = K.op(K.bosh(), K.doira); S = K.op(S, { a: 'eshik+', id: K.dv(S)[1].id, s: 900 }); S = K.op(S, { a: 'devor-', id: K.dv(S)[3].id }); return [K.dv(S).length, K.eshik(S).length, K.xona(S).length]`);
    expect(x).toEqual([0, 0, 1]);
  });
  it('turi butun doiraga beriladi', () => {
    const x = R(`let S = K.op(K.bosh(), K.doira); S = K.op(S, { a: 'devorT', id: K.dv(S)[0].id, t: 'gisht' }); return [...new Set(K.dv(S).map(w => w.type))]`);
    expect(x).toHaveLength(1);
    expect(x[0]).not.toBe('P120');
  });
  it('binodan chiqsa yoki juda kichik boʻlsa, chizilmaydi', () => {
    expect(R(`return K.xato(() => K.op(K.bosh(), { a: 'devor+', c: [2000, 6000], d: [2500, 2500] }))`)).toBe('Devor bino ichida chiziladi');
    expect(R(`return K.xato(() => K.op(K.bosh(), { a: 'devor+', c: [9000, 6000], d: [200, 200] }))`)).toBe('Doira juda kichik');
  });
});

describe('egri devordagi eshik', () => {
  it('yoyga eshik qoʻyiladi va suriladi', () => {
    const x = R(`let S = K.op(K.bosh(), K.yoy); const w = K.dv(S)[0], L = YOY.uzun(S.M, w); S = K.op(S, { a: 'eshik+', id: w.id, s: L / 2 }); const d = K.eshik(S)[0], e = BP.eshikXona(S, d.id), T = K.op(S, { a: 'eshik', id: d.id, s: 1200 });
      return { L, s: d.s, ikki: !!(e.a && e.b && e.a !== e.b), s2: K.eshik(T)[0].s }`);
    yaqin(x.L, Math.PI * 3000, 5);
    yaqin(x.s, x.L / 2, 5);
    expect(x.ikki).toBe(true);
    expect(x.s2).toBe(1200);
  });
  it('doirada eshik butun aylana boʻylab yuradi, xona yopiq qoladi', () => {
    const x = R(`let S = K.op(K.bosh(), K.doira); const n = K.dv(S).length; S = K.op(S, { a: 'eshik+', id: K.dv(S)[0].id, s: 900 }); const out = [];
      for (let i = 0; i < 12; i++) { const d = K.eshik(S)[0]; S = K.op(S, { a: 'eshik', id: d.id, s: d.s + 1300 }); const e = K.eshik(S)[0], w = BP.devor(S, e.host), p = YOY.joyi(S.M, w, e.s).p, L = YOY.uzun(S.M, w), an = analyze(S.M).levels.L2;
        out.push({ g: Math.round(Math.atan2(p.y - 6000, p.x - 9000) * 180 / Math.PI), r: Math.round(Math.hypot(p.x - 9000, p.y - 6000)), chet: Math.min(e.s, L - e.s), x: K.xona(S).length, bad: an.openings.filter(o => o.bad).length, q: K.sh(S).t, n: K.dv(S).length }); } return { out, n }`);
    x.out.forEach((o: any, i: number) => { yaqin(o.r, 2500, 3); expect(o.chet).toBeGreaterThan(400); expect(o).toMatchObject({ x: 2, bad: 0, q: 'doira', n: x.n }); if (i) { const d = ((o.g - x.out[i - 1].g) % 360 + 360) % 360; yaqin(Math.min(d, 360 - d), 1300 / 2500 * 180 / Math.PI, 1.6); } });
    expect(new Set(x.out.map((o: any) => Math.sign(((o.g + 360) % 360) - 180))).size).toBe(2);
  });
  it('ikki eshik bir-birining ustiga chiqmaydi', () => {
    const x = R(`let S = K.op(K.bosh(), K.doira); S = K.op(S, { a: 'eshik+', id: K.dv(S)[0].id, s: 900 }); S = K.op(S, { a: 'eshik+', id: K.dv(S)[4].id, s: 900 }); const d = K.eshik(S)[1]; S = K.op(S, { a: 'eshik', id: d.id, s: d.s + 7000 });
      const [p, q] = K.eshik(S).map(e => YOY.joyi(S.M, BP.devor(S, e.host), e.s).p); return Math.hypot(p.x - q.x, p.y - q.y)`);
    expect(x).toBeGreaterThan(800);
  });
  it('eshigi bor doira kattalashsa, eshik oʻz burchagida qoladi', () => {
    const x = R(`let S = K.op(K.bosh(), K.doira); S = K.op(S, { a: 'eshik+', id: K.dv(S)[1].id, s: 900 }); const g = T => { const e = K.eshik(T)[0], p = YOY.joyi(T.M, BP.devor(T, e.host), e.s).p; return Math.atan2(p.y - 6000, p.x - 9000); }; return [g(S), g(K.op(S, { a: 'devorU', id: K.dv(S)[0].id, R: 3500 }))]`);
    yaqin(x[0], x[1], .01);
  });
});

describe('atrofi bilan', () => {
  it('doiraga tiralgan devor doira oʻzgarsa ergashadi', () => {
    const x = R(`let S = K.op(K.bosh(), K.doira); const t = OQ.tort(S, 'L2', [18000, 6000], [11800, 6000], { px: 30 }); S = BP.apply(S, { a: 'devor+', l: 'L2', p: t.a, r: t.b, erkin: 1 }); S = K.op(S, { a: 'devor+', p: [0, 6000], r: [6500, 6000], erkin: 1 });
      const n = K.xona(S).length, T = K.op(S, { a: 'devorU', id: K.dv(S)[0].id, R: 3300 }), U = K.op(S, { a: 'devorU', id: K.dv(S)[0].id, R: 2000 }), uch = Z => { const w = K.dv(Z).filter(e => !e.arc).map(e => BP.pos(Z.M, e)); return w.map(g => [g.a.x, g.b.x].sort((a, b) => a - b)); }; return { n, T: uch(T), U: uch(U), nT: K.xona(T).length, nU: K.xona(U).length }`);
    expect([x.n, x.nT, x.nU]).toEqual([3, 3, 3]);
    x.T.concat(x.U).forEach(([a, b]: number[], i: number) => { const r = i < 2 ? 3300 : 2000; if (a === 0) yaqin(b, 9000 - r, 12); else yaqin(a, 9000 + r, 12); });
  });
  it('yoy tiralgan toʻgʻri devor surilsa, yoyning uchi u bilan ketadi', () => {
    const x = R(`let S = K.op(K.bosh(), { a: 'devor+', p: [0, 6000], r: [18000, 6000], erkin: 1 }, { a: 'devor+', p: [6000, 6000], r: [12000, 6000], m: [9000, 9000], erkin: 1 }); const w = K.dv(S).find(e => !e.arc); S = K.op(S, { a: 'devor', id: w.id, s: 500 }); const y = K.dv(S).find(e => e.arc), q = YOY.shakl(S.M, y), g = BP.pos(S.M, K.dv(S).find(e => !e.arc)); return { q, y: g.a.y, x: K.xona(S).length }`);
    expect(x.y).not.toBe(6000);
    yaqin(x.q.a.y, x.y, 1);
    yaqin(x.q.b.y, x.y, 1);
    expect(x.x).toBe(3);
  });
  it('oʻqlar surilsa, doira doiraligicha qoladi', () => {
    const x = R(`let S = K.op(K.bosh(), K.doira); S = K.op(S, { a: 'eshik+', id: K.dv(S)[1].id, s: 900 }); return [[2, 14000], [0, -2000], [3, 20000]].map(([i, s]) => { const T = K.op(S, { a: 'oq', t: 'x', i, s }); return { q: K.sh(T), x: K.xona(T).length, e: K.eshik(T).length, n: S.oq.x.length }; })`);
    x.forEach((z: any) => { expect(z.q.t).toBe('doira'); expect(z.q.r).toEqual([2500, 2500]); expect([z.x, z.e]).toEqual([2, 1]); });
  });
  it('bino qisqarsa, yoyning uchi tashqi devor bilan ketadi', () => {
    const x = R(`let S = K.op(K.bosh(), { a: 'devor+', p: [18000, 3000], r: [18000, 9000], m: [15000, 6000], erkin: 1 }); return [16500, 19000].map(s => { const T = K.op(S, { a: 'oq', t: 'x', i: 3, s }); return { q: K.sh(T), x: K.xona(T).length }; })`);
    expect(x.map((z: any) => [z.q.a.x, z.q.b.x, z.x])).toEqual([[16500, 16500, 2], [19000, 19000, 2]]);
  });
  it('chetki oʻq olinsa, sigʻmagan doira ketadi, sigʻgani qoladi', () => {
    const x = R(`const S = K.op(K.bosh(), { a: 'devor+', c: [15000, 6000], d: [1500, 1500] }, { a: 'devor+', c: [5000, 6000], d: [1500, 1500] }); const T = K.op(S, { a: 'oq-', t: 'x', id: S.oq.x[3][0] }); return [new Set(K.dv(S).map(w => w.yoy)).size, new Set(K.dv(T).map(w => w.yoy)).size, K.sh(T).c]`);
    expect(x).toEqual([2, 1, [5000, 6000]]);
  });
  it('doira ustiga qiya devor tushsa, xonalarga boʻlinadi', () => {
    const x = R(`let S = K.op(K.bosh(), K.doira); const t = OQ.tort(S, 'L2', [6500, 6000], [11500, 6000], { px: 30 }); S = BP.apply(S, { a: 'devor+', l: 'L2', p: t.a, r: t.b, erkin: 1 }); return K.xona(S)`);
    expect(x).toHaveLength(3);
    yaqin(x[0], x[1], .2);
  });
  it('fasad raqamlari yoy sababli buzilmaydi', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira); return ['K', 'H', 'C', 'O'].map(f => [BP.fasInfo(K.bosh(), f, 'L2').n, BP.fasInfo(S, f, 'L2').n])`);
    x.forEach(([a, b]: number[]) => expect(b).toBe(a));
  });
  it('buyruq soʻzi oddiy oʻzbekcha', () => {
    const x = R(`const S = K.op(K.bosh(), K.yoy, K.doira), y = K.dv(S)[0].id, d = K.dv(S)[1].id; return [K.yoy, K.doira, K.oval, { a: 'devorU', id: y, R: 4000 }, { a: 'devorU', id: d, R: 3000 }, { a: 'devorU', id: d, c: [8000, 6000] }, { a: 'devor-', id: d }].map(o => BP.soz(S, o, K.op(S, o.c && o.d ? { a: 'devorU', id: d, R: 2400 } : o.m ? { a: 'devorU', id: y, R: 3500 } : o)))`);
    expect(x.join(' | ')).toBe('Yoy devor chizildi | Doira devor chizildi | Oval devor chizildi | Yoy devor radiusi 4 m boʻldi | Doira devor radiusi 3 m boʻldi | Doira devor surildi | Doira devor oʻchirildi');
  });
});

describe('boshqa boʻlimlar', () => {
  it('chekingan qavatda yoy yangi chiziqda kesiladi, butun doira joyida qoladi', () => {
    const x = R(`let S = K.op(K.bosh(), { a: 'devor+', c: [5000, 5000], d: [1500, 1500] }, { a: 'devor+', p: [10000, 12000], r: [15000, 12000], m: [12500, 6500], erkin: 1 }); S = BP.apply(S, { a: 'chekin', f: 'K', q: 5, d: 1200 });
      const Q = BP.qS(S, 5), W = Q.M.el.filter(e => e.cat === 'wall' && e.level === 'L2' && e.arc); return { n: BP.xonalar(Q.M, 'L2').length, y: W.filter(e => !e.yoy).map(e => { const g = BP.pos(Q.M, e); return [g.a.y, g.b.y]; }), h: W.filter(e => e.yoy).length }`);
    expect(x).toEqual({ n: 3, y: [[10801, 10801]], h: 8 });
  });
  it('1-qavat rejasi alohida boʻlsa ham chiziladi', () => {
    const x = R(`let S = BP.apply(K.bosh(), { a: 'bir', v: 0 }); S = BP.apply(S, Object.assign({}, K.doira, { l: 'L1' })); return ['L1', 'L2'].map(l => BP.xonalar(S.M, l).length)`);
    expect(x).toEqual([2, 1]);
  });
  it('bino shakli oʻzgarsa, sigʻgan yoy qoladi, sigʻmagani ketadi', () => {
    const x = R(`let S = K.op(K.bosh(), { a: 'devor+', c: [4000, 9000], d: [1500, 1500] }, { a: 'devor+', c: [15000, 3000], d: [1500, 1500] }); const T = BP.apply(S, { a: 'burchak', t: 'O', x: 6000, y: 6000 }); return [new Set(K.dv(S).map(w => w.yoy)).size, new Set(K.dv(T).filter(w => w.yoy).map(w => w.yoy)).size]`);
    expect(x).toEqual([2, 1]);
  });
  it('doira xonaning eni va boʻyi markazidan oʻlchanadi, yozilsa doira oʻzgaradi', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira), r = BP.xonalar(S.M, 'L2').sort((a, b) => a.net - b.net)[0], X = OL.xona(S, 'L2', r.n), T = BP.apply(S, OL.amal(X.en.R, 0, 5880)); return { en: X.en.v, boy: X.boy.v, q: K.sh(T) }`);
    expect([x.en, x.boy]).toEqual([4880, 4880]);
    expect(x.q.r).toEqual([3000, 2500]);
  });
  it('atrofidagi xonaning oʻlcham chizigʻi doirani kesib oʻtmaydi', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira), r = BP.xonalar(S.M, 'L2').sort((a, b) => b.net - a.net)[0], X = OL.xona(S, 'L2', r.n), O = r.orol[0]; return { y: X.en.a.y, x: X.boy.a.x, en: X.en.v, oy: [Math.min(...O.map(p => p.y)), Math.max(...O.map(p => p.y))], ox: [Math.min(...O.map(p => p.x)), Math.max(...O.map(p => p.x))] }`);
    expect(x.y < x.oy[0] || x.y > x.oy[1]).toBe(true); expect(x.x < x.ox[0] || x.x > x.ox[1]).toBe(true); expect(x.en).toBeGreaterThan(17000);
  });
  it('saqlash uchun yozilgan model oʻzgarmay ochiladi', () => {
    const x = R(`const S = K.op(K.bosh(), K.oval, K.yoy), T = JSON.parse(JSON.stringify(S)); return [K.xona(S), K.xona(T), YOY.shakl(T.M, K.dv(T)[0]).r]`);
    expect(x[0]).toEqual(x[1]);
    expect(x[2]).toEqual([3000, 2000]);
  });
});

describe('koʻrsatkich bilan chizish', () => {
  it('yoyning egilishi koʻrsatkichga ergashadi, yarim aylanaga yopishadi, tekisida natija yoʻq', () => {
    const x = R(`const a = { x: 4000, y: 0 }, b = { x: 10000, y: 0 }, f = (y, o) => YOY.egish(a, b, { x: 6500, y }, Object.assign({ px: 20 }, o)); return [f(2920), f(1730), f(1733, { erkin: 1 }), f(20), f(20000), f(-1000)]`);
    expect(x[0]).toMatchObject({ m: [7000, 3000], R: 3000, yarim: true });
    expect(x[1].m).toEqual([7000, 1750]); expect(x[1].yarim).toBe(false);
    expect(x[2].m).toEqual([7000, 1730]);
    expect(x[3]).toBeNull();
    expect(x[4].m[1]).toBeLessThanOrEqual(9000);
    expect(x[5].m).toEqual([7000, -1000]);
  });
  it('yozilgan radius yoyni koʻrsatkich tomonga egadi', () => {
    const x = R(`const f = y => YOY.egish({ x: 4000, y: 0 }, { x: 10000, y: 0 }, { x: 7000, y }, { px: 20, R: 5000 }); return [f(300), f(-300), K.xato(() => YOY.egish({ x: 0, y: 0 }, { x: 6000, y: 0 }, { x: 3000, y: 900 }, { px: 20, R: 1000 }))]`);
    expect(x[0]).toMatchObject({ m: [7000, 1000], R: 5000 });
    expect(x[1].m).toEqual([7000, -1000]);
    expect(x[2]).toMatch(/kamida 3 m/);
  });
  it('doira markazi xona oʻrtasiga yoki bor doiraning markaziga yopishadi', () => {
    const x = R(`const S = K.bosh(), T = K.op(S, { a: 'devor+', c: [4000, 4000], d: [2000, 2000] }), f = (S, x, y, o) => YOY.markaz(S, 'L2', { x, y }, Object.assign({ px: 20 }, o)); return [f(S, 9090, 5930), f(T, 4060, 3950), f(S, 5013, 7031), f(S, 5013, 7031, { erkin: 1 }), f(S, -900, 500)]`);
    expect(x[0]).toEqual({ p: [9000, 6000], nima: 'xona' });
    expect(x[1]).toEqual({ p: [4000, 4000], nima: 'doira' });
    expect(x[2]).toEqual({ p: [5000, 7050], nima: null });
    expect(x[3]).toEqual({ p: [5010, 7030], nima: null });
    expect(x[4]).toBeNull();
  });
  it('radius va oval yarim oʻlchamlari yaxlitlanadi, tengiga yaqin oval doiraga yopishadi', () => {
    const x = R(`const c = { x: 9000, y: 6000 }; return [YOY.radius(c, { x: 10500, y: 8000 }, { px: 20 }), YOY.radius(c, { x: 12020, y: 7980 }, { px: 20, oval: 1 }), YOY.radius(c, { x: 11020, y: 4080 }, { px: 20, oval: 1 }), YOY.radius(c, { x: 9010, y: 6010 }, { px: 20 })]`);
    expect(x[0]).toEqual([2500, 2500]); expect(x[1]).toEqual([3000, 2000]); expect(x[2]).toEqual([2000, 2000]); expect(x[3]).toEqual([400, 400]);
  });
  it('eshik butun aylana boʻylab koʻrsatkichga ergashadi', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira), w = K.dv(S)[0], c = { x: 9000, y: 6000 }, P = t => ({ x: c.x + 2600 * Math.cos(t), y: c.y + 2600 * Math.sin(t) }), s0 = YOY.yur(S.M, w, P(0)); return [1, 2, 3, -1, -2, -3].map(t => YOY.yur(S.M, w, P(t), s0) - s0)`);
    x.forEach((v: number, i: number) => yaqin(v, [1, 2, 3, -1, -2, -3][i] * 2500, 25));
  });
});

describe('ichida doira xona turgan xona', () => {
  it('kesimda xona ikki boʻlakka ajraladi, orqadagi doira devori koʻrinadi va bukilgan joylariga chiziq tushmaydi', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira), f = v => { const Q = { id: 'k', p: 'y', v, q: 1 }; return KS.kesik(S, Q).X.filter(x => x.q === 2).map(x => Math.round((x.b - x.a) / 10) / 100); };
      const D = KC.ichi(S, { id: 'k', p: 'y', v: 2500, q: 1 }).find(r => r.q === 2).D, E = KC.ichi(S, { id: 'k', p: 'y', v: 2500, q: -1 }).find(r => r.q === 2).D; return { orta: f(6000), chet: f(2000), n: D.length, silliq: D.filter(d => d.silliq).length, bosh: E.length }`);
    expect(x.orta).toEqual([6.24, 4.88, 6.24]);
    expect(x.chet).toEqual([17.6]);
    expect(Math.max(x.n, x.bosh)).toBeGreaterThan(10); // bir tomonda doira koʻrinadi
    expect(Math.min(x.n, x.bosh)).toBe(1); // ikkinchisida faqat tekis devor
    expect(x.silliq).toBeGreaterThanOrEqual(Math.max(x.n, x.bosh) > 10 && x.n > x.bosh ? x.n - 4 : 0);
  });
  it('mebel doira devoriga kirmaydi, doiraning oʻzi ham jihozlanadi', () => {
    const x = R(`const S = K.op(K.bosh(), K.doira), L = BP.xonalar(S.M, 'L2'), tashqi = L.find(r => r.orol), doira = L.find(r => !r.orol), m = (x, y) => ({ id: 'a', t: 'stol', l: 'L2', r: 0, x, y });
      const j = ['Oshxona', 'Yotoqxona', 'Hammom', 'Kabinet'].map(n => [doira, tashqi].map(r => { r.name = n; const M = JL.jihozla(S, 'L2', r, 0); return [M.length, M.every(z => JZ.sigadi(r, z))]; })); return { orol: JZ.sigadi(tashqi, m(9000, 6000)), chetida: JZ.sigadi(tashqi, m(9000, 8500)), bosh: JZ.sigadi(tashqi, m(3000, 6000)), ichki: JZ.sigadi(doira, m(9000, 6000)), j }`);
    expect([x.orol, x.chetida, x.bosh, x.ichki]).toEqual([false, false, true, true]);
    x.j.flat().forEach(([n, ok]: [number, boolean]) => { expect(n).toBeGreaterThan(4); expect(ok).toBe(true); });
  });
  it('bukilgan devordagi eshik oldi boʻsh qoladi, stullar doira devoriga kirmaydi', () => {
    const x = R(`let S = K.op(K.bosh(), { a: 'devor+', l: 'L2', c: [4600, 8300], d: [3100, 2100] }); const v = S.M.el.find(e => e.yoy && e.level === 'L2'); S = BP.apply(S, { a: 'eshik+', id: v.id, s: YOY.uzun(S.M, v) * .4 });
      BP.xonalar(S.M, 'L2').map(r => [r.n, r.net]).forEach(([n, m]) => { S = BP.apply(S, { a: 'xonaNom', l: 'L2', xona: n, nom: m > 60 ? 'Mehmonxona' : 'Kabinet' }); });
      const E = JZ.eshiklar(S, 'L2'), Q = BP.xonalar(S.M, 'L2').map(r => ({ r, J: JL.jihozla(S, 'L2', r, 0) })); return { soni: Q.map(q => q.J.length), eshik: Q.flatMap(q => q.J.filter(m => !JZ.TUR[m.t].yer && JZ.TUR[m.t].z[0] <= 800 && E.some(z => { const b = JZ.quti(m); return Math.min(z.x1, b.x1) - Math.max(z.x0, b.x0) > -200 && Math.min(z.y1, b.y1) - Math.max(z.y0, b.y0) > -200; })).map(m => m.t)), stul: Q.flatMap(q => q.J.filter(m => m.t === 'stol').flatMap(m => { const b = JZ.toliqQuti(m); return [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].filter(([x, y]) => !JZ.polyda(q.r, { x, y }, 20)); })) }`);
    expect(x.soni.every((n: number) => n > 2)).toBe(true); expect(x.eshik).toEqual([]); expect(x.stul).toEqual([]);
  });
  it('atrofidagi xonaga berilgan nom doira xonaga tushmaydi', () => {
    const x = R(`let S = K.op(K.bosh(), K.doira); BP.xonalar(S.M, 'L2').map(r => [r.n, r.orol ? 'Mehmonxona' : 'Kabinet']).forEach(([xona, nom]) => { S = K.op(S, { a: 'xonaNom', xona, nom }); }); const id = S.M.el.filter(e => e.cat === 'zone' && e.level === 'L2').map(e => e.id); return { n: BP.xonalar(S.M, 'L2').map(r => [!!r.orol, r.name]), id: id.length - new Set(id).size }`);
    expect(x.n).toEqual([[false, 'Kabinet'], [true, 'Mehmonxona']]);
    expect(x.id).toBe(0);
  });
  it('doira xona ajratilgandan keyin ham oldingi xona nomi oʻzida qoladi', () => {
    const x = R(`let S = K.op(K.bosh(), { a: 'xonaNom', xona: 1, nom: 'Mehmonxona' }, K.doira); const d = BP.xonalar(S.M, 'L2').find(r => !r.orol); S = K.op(S, { a: 'xonaNom', xona: d.n, nom: 'Kabinet' }); const id = S.M.el.filter(e => e.cat === 'zone' && e.level === 'L2').map(e => e.id); return { n: BP.xonalar(S.M, 'L2').map(r => [!!r.orol, r.name]), id: id.length - new Set(id).size }`);
    expect(x.n).toEqual([[false, 'Kabinet'], [true, 'Mehmonxona']]);
    expect(x.id).toBe(0);
  });
  it('polning uzluksiz chegarasi maydonni saqlaydi, ikki doirada ham', () => {
    const x = R(`const S = K.op(K.bosh(), { a: 'devor+', c: [5000, 6000], d: [2000, 2000] }, { a: 'devor+', c: [13000, 6000], d: [2500, 1500] }), y = P => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2e6, r = BP.xonalar(S.M, 'L2').find(r => r.orol); return [r.net, y(YOY.qirqimli(r, r.netPoly)), r.orol.length]`);
    expect(x[2]).toBe(2);
    yaqin(x[0], x[1], .02);
  });
  it('yoysimon binoda ham maydondan doira xona ayiriladi', () => {
    const x = R(`const f = (...L) => { const S = BP.apply(K.op(K.bosh(), ...L), { a: 'yoy', b: 90 }); return [BP.xonalar(S.M, 'L2').reduce((s, r) => s + EG.maydon(S, r), 0), EG.ber(S).ulush(3000)]; }; return [f(), f({ a: 'devor+', c: [9000, 3000], d: [2500, 2500] })]`);
    yaqin(x[0][0] - x[1][0], 2 * Math.PI * 2.5 * .12 * x[1][1], .15); // kamaygani — faqat doira devorining oʻz izi
  });
  it('eshik aylana boʻylab ustundan oshib oʻtadi', () => {
    const x = R(`let S = K.op(K.bosh(), { a: 'devor+', c: [14500, 6500], d: [2550, 2550] }); const w = K.dv(S)[0], L = K.sh(S).L; S = BP.apply(S, { a: 'eshik+', id: w.id, s: L * .6 }); const d = K.eshik(S)[0], P = S => { const d = K.eshik(S)[0]; return YOY.joyi(S.M, S.M.el.find(e => e.id === d.host), d.s).p; }, a = P(S), h = S.M.el.find(e => e.id === d.host), T = BP.apply(S, { a: 'eshik', id: d.id, s: YOY.yur(S.M, h, { x: 14500, y: 9050 }, d.s) }), b = P(T); return { a: [a.x, a.y], b: [b.x, b.y] }`);
    yaqin(x.b[0], 14500, 60); yaqin(x.b[1], 9050, 30);
  });
});
