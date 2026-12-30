/* Rejada devor chizish: erkin burchak, yopishish, uchidan choʻzish (oqlar.js: tort, chiz, devorU) */
import { expect, it, describe } from 'vitest';
// @ts-ignore
import { yukla } from './binokor/yukla.mjs';

const J = yukla();
/* K — sinov ichidagi yordamchilar. Bino 18 × 12 m, oʻqlar 0/6/12/18 va 0/6/12 m, koʻcha pastda (y = 12000) */
J(`var K = {
  bosh: () => OQ.yasa({}),
  ich: S => S.M.el.filter(e => e.cat === 'wall' && e.level === 'L2' && !/^[TF]400$/.test(e.type)).map(e => { const g = BP.pos(S.M, e); return { id: e.id, t: e.type, a: [g.a.x, g.a.y], b: [g.b.x, g.b.y] }; }),
  xona: S => BP.xonalar(S.M, 'L2').map(r => Math.round(r.net * 10) / 10).sort((a, b) => a - b),
  tort: (S, b, p, o) => OQ.tort(S, 'L2', b, p, Object.assign({ px: 30 }, o)),
  chiz: (S, b, p, o) => { const t = K.tort(S, b, p, o); return BP.apply(S, { a: 'devor+', l: 'L2', p: t.a, r: t.b, erkin: 1 }); },
  xato: f => { try { f(); return ''; } catch (e) { return e.message; } } };`);
const R = (kod: string) => JSON.parse(J(`JSON.stringify((() => { ${kod} })())`));

describe('yoʻnalish', () => {
  it('qiya tortilgan devor qiya qoladi', () => {
    const t = R(`return K.tort(K.bosh(), [3000, 8000], [7000, 10300])`);
    expect(Math.abs(t.b[0] - 7000)).toBeLessThan(60);
    expect(Math.abs(t.b[1] - 10300)).toBeLessThan(60);
    expect(t.deg).toBe(30);
  });
  it('tik va yotiqqa yaqini toʻgʻrilanadi, 45° ga yaqini 45° boʻladi', () => {
    const [y, q] = R(`const S = K.bosh(); return [K.tort(S, [2000, 8000], [5000, 8200]), K.tort(S, [2000, 8000], [4000, 10080])]`);
    expect(y.a[1]).toBe(y.b[1]);
    expect(Math.abs(q.b[0] - q.a[0])).toBe(Math.abs(q.b[1] - q.a[1]));
  });
  it('Shift bosilsa, yopishmaydi', () => {
    const t = R(`return K.tort(K.bosh(), [2000, 8000], [5000, 8200], { erkin: 1 })`);
    expect(t.b[1]).not.toBe(t.a[1]);
  });
  it('bor qiya devorga parallel va perpendikulyar chiziladi', () => {
    const [p, q] = R(`const S = K.chiz(K.bosh(), [6000, 6000], [9000, 12000]);
      return [K.tort(S, [2000, 7000], [4050, 11000]), K.tort(S, [12000, 11000], [14000, 9900])]`);
    expect(Math.abs((p.b[0] - p.a[0]) / (p.b[1] - p.a[1]) - .5)).toBeLessThan(.01);
    expect(Math.abs((q.b[1] - q.a[1]) / (q.b[0] - q.a[0]) + .5)).toBeLessThan(.01);
  });
});

describe('uchlari oʻzi qoʻshiladi', () => {
  it('devorga 0,8 m dan kam qolsa, yetib boradi va xona boʻlinadi', () => {
    const x = R(`const S = K.chiz(K.bosh(), [9000, 700], [9000, 11200]); return { w: K.ich(S), x: K.xona(S) }`);
    expect(x.w).toHaveLength(1);
    expect([x.w[0].a[1], x.w[0].b[1]].sort((a, b) => a - b)).toEqual([0, 12000]);
    expect(x.x).toHaveLength(2);
  });
  it('bir metrdan koʻp ochiq qolgan joy oʻtish boʻlib qoladi', () => {
    const t = R(`return K.tort(K.bosh(), [9000, 0], [9000, 10500])`);
    expect(t.b[1]).toBe(10500);
    expect([t.ulA, t.ulB]).toEqual([true, false]);
  });
  it('tashqi devordan chiqib ketmaydi', () => {
    const t = R(`return K.tort(K.bosh(), [9000, 6000], [22000, 14000])`);
    expect(t.b[0]).toBeLessThanOrEqual(18000);
    expect(t.b[1]).toBeLessThanOrEqual(12000);
    expect(t.ulB).toBe(true);
  });
  it('qiya devor uchidan toʻgʻri devor davom etsa, orasi ochiq qolmaydi', () => {
    const x = R(`let S = K.bosh(), t = K.tort(S, [4000, 0], [7130, 5170]); S = BP.apply(S, { a: 'devor+', l: 'L2', p: t.a, r: t.b, erkin: 1 });
      const u = K.tort(S, t.b, [t.b[0] + 40, 11900]); S = BP.apply(S, { a: 'devor+', l: 'L2', p: u.a, r: u.b, erkin: 1 }); return { t, u, x: K.xona(S) }`);
    expect(x.t.ulB).toBe(false);
    expect(x.u.a).toEqual(x.t.b);
    expect(x.x).toHaveLength(2);
  });
  it('yozilgan uzunlik koʻrinadigan uzunlik boʻladi: qoʻshilgan devorning yarmi hisobga olinmaydi', () => {
    const [a, b] = R(`const S = K.bosh(); return [K.tort(S, [9000, 0], [9100, 3000], { uz: 4200 }), K.tort(S, [3000, 8000], [7000, 10300], { uz: 2500 })]`);
    expect(a.b).toEqual([9000, 4400]); // tashqi devorning yarmi 200 mm
    expect(a.L).toBe(4200);
    expect(Math.abs(Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]) - 2500)).toBeLessThan(2);
  });
});

describe('qiya devor modelda', () => {
  it('xonani boʻladi, yuzasi yoʻqolmaydi', () => {
    const x = R(`const S0 = K.bosh(), S = K.chiz(S0, [6000, 0], [9000, 12000]); return [K.xona(S0), K.xona(S), K.ich(S)]`);
    expect(x[1]).toHaveLength(2);
    expect(x[1][0] + x[1][1]).toBeGreaterThan(x[0][0] - 2);
    expect(x[2][0].t).toBe('P120');
  });
  it('unga eshik qoʻyiladi, eshik devor boʻylab suriladi, devorning oʻzi parallel suriladi', () => {
    const x = R(`let S = K.chiz(K.bosh(), [6000, 0], [9000, 12000]); const w = K.ich(S)[0], d = OQ.devorda(S, 'L2', 7500, 6050);
      S = BP.apply(S, { a: 'eshik+', id: d.e.id, s: d.s }); const e = S.M.el.find(z => z.cat === 'door' && z.level === 'L2'), s0 = e.s;
      const T = BP.apply(S, { a: 'eshik', id: e.id, s: s0 + 1500 }), U = BP.apply(T, { a: 'devor', id: w.id, s: 600 });
      return { teng: d.e.id === w.id, s0, s1: T.M.el.find(z => z.id === e.id).s, w, v: K.ich(U)[0], x: K.xona(U) }`);
    expect(x.teng).toBe(true);
    expect(Math.abs(x.s0 - 6200)).toBeLessThan(250);
    expect(x.s1 - x.s0).toBe(1500);
    expect([x.v.a[1], x.v.b[1]].sort((a: number, b: number) => a - b)).toEqual([0, 12000]);
    expect(x.v.a[0]).not.toBe(x.w.a[0]);
    expect(x.x).toHaveLength(2);
  });
  it('zina va eshik ustiga tushmaydi, ustma-ust chizilmaydi', () => {
    const x = R(`let S = BP.apply(K.bosh(), { a: 'zina+', t: 'ikki' }); const z = S.yad[0], q = ZN.quti(S, z), c = [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2];
      const zina = K.xato(() => BP.apply(S, { a: 'devor+', l: 'L2', p: [Math.max(200, c[0] - 2000), Math.max(200, c[1] - 1500)], r: [Math.min(17800, c[0] + 2000), Math.min(11800, c[1] + 1500)], erkin: 1 }));
      let T = K.chiz(K.bosh(), [0, 6000], [18000, 6000]); T = BP.apply(T, { a: 'eshik+', id: K.ich(T)[0].id, s: 9000 }); const e = T.M.el.find(d => d.cat === 'door'), g = BP.pos(T.M, T.M.el.find(w => w.id === e.host)), x = Math.abs(e.s - (g.a.x < g.b.x ? 0 : 18000));
      const eshik = K.xato(() => BP.apply(T, { a: 'devor+', l: 'L2', p: [x, 6000], r: [x + 2000, 10000], erkin: 1 }));
      const U = K.chiz(K.bosh(), [6000, 0], [9000, 12000]), ust = K.xato(() => K.chiz(U, [6000, 0], [9000, 12000])); return { zina, eshik, ust }`);
    expect(x.zina).toMatch(/zinaga/);
    expect(x.eshik).toMatch(/eshik/);
    expect(x.ust).toMatch(/devor bor|juda yaqin/);
  });
  it('fasadda deraza qiya devor uchiga tushmaydi: uchi fasad boʻylab kengroq hisoblanadi', () => {
    const [q, t] = R(`const h = S => BP.tutash(S.M, BP.devor(S, S.fas.K.walls.L2))[0].t; return [h(K.chiz(K.bosh(), [6000, 6000], [9000, 12000])), h(K.chiz(K.bosh(), [9000, 6000], [9000, 12000]))]`);
    expect(t).toBe(120);
    expect(q).toBeGreaterThan(130);
  });
});

describe('uchidan choʻzish', () => {
  it('choʻzilganda ochiq uch devorga qoʻshiladi, oʻzi va eshigi saqlanadi', () => {
    const x = R(`let S = BP.apply(K.bosh(), { a: 'devor+', l: 'L2', p: [9000, 0], r: [9000, 7000], erkin: 1 }); const w = K.ich(S)[0]; S = BP.apply(S, { a: 'eshik+', id: w.id, s: 3000 });
      const e = S.M.el.find(d => d.cat === 'door' && d.level === 'L2'), y = w.b[1] > w.a[1] ? 1 : 0, T = BP.apply(S, { a: 'devorU', id: w.id, uch: y, p: [9000, 12000] }), v = K.ich(T);
      return { id: w.id, v, e: T.M.el.filter(d => d.cat === 'door' && d.level === 'L2').map(d => [d.id, d.host]), e0: e.id, x: K.xona(T), soni: K.xona(S).length, soz: BP.soz(S, { a: 'devorU', id: w.id, uch: y, p: [9000, 12000] }, T) }`);
    expect(x.soni).toBe(1);
    expect(x.v).toHaveLength(1);
    expect(x.v[0].id).toBe(x.id);
    expect(x.e).toEqual([[x.e0, x.id]]);
    expect(x.x).toHaveLength(2);
    expect(x.soz).toMatch(/Devor/);
  });
  it('boshidan qisqartirilsa, eshik joyida qoladi; eshikka joy qolmasa rad etiladi', () => {
    const x = R(`let S = BP.apply(K.bosh(), { a: 'devor+', l: 'L2', p: [9000, 0], r: [9000, 12000], erkin: 1 }); const w = K.ich(S)[0]; S = BP.apply(S, { a: 'eshik+', id: w.id, s: 6500 });
      const joy = T => { const d = T.M.el.find(z => z.cat === 'door' && z.level === 'L2'), g = BP.pos(T.M, BP.devor(T, d.host)), L = Math.hypot(g.b.x - g.a.x, g.b.y - g.a.y); return Math.round(g.a.y + (g.b.y - g.a.y) * d.s / L); };
      const T = BP.apply(S, { a: 'devorU', id: w.id, uch: 0, p: [w.a[0], w.a[1] + (w.b[1] > w.a[1] ? 1 : -1) * 2000] }); return { a: joy(S), b: joy(T), x: K.xato(() => BP.apply(S, { a: 'devorU', id: w.id, uch: 0, p: [9000, joy(S)] })) }`);
    expect(x.b).toBe(x.a);
    expect(x.x).toMatch(/[Ee]shik/);
  });
  it('uchi yonga tortilsa, devor qiya boʻladi; uzunligi yozilsa, ochiq uchi suriladi', () => {
    const x = R(`const S = BP.apply(K.bosh(), { a: 'devor+', l: 'L2', p: [9000, 0], r: [9000, 7000], erkin: 1 }), w = K.ich(S)[0], u = w.b[1] === 7000 ? 1 : 0;
      const T = BP.apply(S, { a: 'devorU', id: w.id, uch: u, p: [11000, 7000] }), U = BP.apply(S, { a: 'devorU', id: w.id, uz: 5000 }); return { T: K.ich(T)[0], U: K.ich(U)[0] }`);
    expect(x.T.a[0]).not.toBe(x.T.b[0]);
    expect(Math.max(x.U.a[1], x.U.b[1])).toBe(5200);
  });
  it('qiya devorning uchi tortilsa, oʻz yoʻnalishida uzayadi va boshi siljimaydi', () => {
    const x = R(`const S = BP.apply(K.bosh(), { a: 'devor+', l: 'L2', p: [3000, 3000], r: [6000, 4100], erkin: 1 }), w = K.ich(S)[0], t = K.tort(S, w.a, [9000, 5400], { siz: w.id }), u = (t.b[1] - t.a[1]) / (t.b[0] - t.a[0]); return { a: t.a, u, w: w.a }`);
    expect(x.a).toEqual(x.w);
    expect(x.u).toBeCloseTo(1100 / 3000, 2);
  });
  it('koʻrinadigan uzunligi, burchagi va ochiq uchlari', () => {
    const x = R(`const S = BP.apply(K.bosh(), { a: 'devor+', l: 'L2', p: [9000, 0], r: [9000, 7000], erkin: 1 }), Q = K.chiz(K.bosh(), [6000, 0], [9000, 12000]); return [OQ.uzunligi(S, K.ich(S)[0].id), OQ.uzunligi(Q, K.ich(Q)[0].id)]`);
    expect(x[0]).toMatchObject({ v: 6800, qiya: false, deg: 90 });
    expect(x[0].ochiq.length).toBe(1);
    expect(x[1]).toMatchObject({ qiya: true, deg: 76, ochiq: [] });
  });
  it('tashqi devorning uchi tortilmaydi', () => {
    expect(R(`const S = K.bosh(); return K.xato(() => BP.apply(S, { a: 'devorU', id: S.fas.K.walls.L2, uch: 0, p: [0, 0] }))`)).toMatch(/Tashqi devor/);
  });
});

describe('boshqa shakldagi bino', () => {
  it('L binoda ochiq burchakka chiqmaydi', () => {
    const x = R(`const S = BP.apply(K.bosh(), { a: 'burchak', t: 'O' }), k = LSH.kesik(S), t = K.tort(S, [2000, 11000], [17500, 1000]); return { k, t, ich: LSH.ichida(S, t.b[0], t.b[1], 250) }`);
    expect(x.k).toBeTruthy();
    expect(x.t.ulB).toBe(true);
    expect(x.ich).toBe(true);
  });
  it('qiya fasadgacha yetgan toʻgʻri devor fasadda toʻxtaydi', () => {
    const x = R(`const S = BP.apply(K.bosh(), { a: 'qiya', t: 'KO', x: 5000, y: 5000 }), t = K.tort(S, [6000, 10000], [17900, 10000]), T = BP.apply(S, { a: 'devor+', l: 'L2', p: t.a, r: t.b, erkin: 1 }); return { t, x: K.xona(T).length, x0: K.xona(S).length }`);
    expect(x.t.b[0]).toBeLessThan(15100);
    expect(x.t.ulB).toBe(true);
  });
});

it('alohida 1-qavat rejasida ham chiziladi, umumiy rejada hamma qavatga tushadi', () => {
  const x = R(`const S = K.bosh(), A = K.chiz(S, [6000, 0], [9000, 12000]), B0 = BP.apply(S, { a: 'bir', v: 0 }), B = BP.apply(B0, { a: 'devor+', l: 'L1', p: [6000, 0], r: [9000, 12000], erkin: 1 }), n = (T, l) => BP.xonalar(T.M, l).length; return [n(A, 'L1'), n(A, 'L2'), n(B, 'L1'), n(B, 'L2')]`);
  expect(x).toEqual([2, 2, 2, 1]);
});

describe('qiya devorli xona', () => {
  const QIYA = `const S = BP.apply(K.bosh(), { a: 'devor+', l: 'L2', p: [6000, 0], r: [9000, 12000], erkin: 1 }), id = K.ich(S)[0].id;`;
  it('eni qiya devorning yuzasigacha oʻlchanadi', () => {
    const x = R(`${QIYA} const o = OL.xona(S, 'L2', 1); return { c: o.c, b: o.en.b, v: o.en.v }`);
    const yuz = 6000 + x.b.y / 4 - 60 / Math.cos(Math.atan(1 / 4));   // devor oʻqi x = 6000 + y / 4, qalinligining yarmi 60 mm
    expect(Math.abs(x.b.x - yuz)).toBeLessThan(15);
    expect(Math.abs(x.v - (yuz - 200))).toBeLessThan(15);
  });
  it('maydoni yozilsa, qiya devor oʻziga parallel suriladi', () => {
    const x = R(`${QIYA} const o = OL.xona(S, 'L2', 1).maydon.R, T = BP.apply(S, Object.assign({}, o.T[0].op, { m2: 70 })), w = K.ich(T)[0]; return { n: o.T.length, nom: o.T[0].nom, net: BP.xonalar(T.M, 'L2').map(r => r.net), qiya: (w.b[0] - w.a[0]) / (w.b[1] - w.a[1]) }`);
    expect(x.n).toBe(1);
    expect(x.nom).toBe('oʻngdagi devor');
    expect(x.net).toContain(70);
    expect(x.qiya).toBeCloseTo(.25, 2);
  });
});

it('qiya devorli xonaning eni yozilsa, tashqi devor emas, qiya devor suriladi', () => {
  const x = R(`const S = BP.apply(K.bosh(), { a: 'devor+', l: 'L2', p: [6000, 0], r: [9000, 12000], erkin: 1 }), o = OL.xona(S, 'L2', 1).en.R, q = OL.qoy(S, o, 0, 8000), B = Z => { const b = BP.bino(Z); return b.xr - b.xl; }; return { nom: o.T[0].nom, en: OL.xona(q.S, 'L2', 1).en.v, bino: [B(S), B(q.S)] }`);
  expect(x.nom).toBe('oʻngdagi devor');
  expect(x.bino[1]).toBe(x.bino[0]);
  expect(Math.abs(x.en - 8000)).toBeLessThan(80);
});

it('rejasi umumiy binoda 1-qavatdagi xonaga vazifa berilsa, hamma qavatda saqlanadi', () => {
  expect(R(`const S = K.chiz(K.bosh(), [9000, 0], [9000, 12000]), T = BP.apply(S, { a: 'xonaNom', l: 'L1', xona: 1, nom: 'Oshxona' }); return ['L1', 'L2'].map(l => BP.xonalar(T.M, l)[0].name)`)).toEqual(['Oshxona', 'Oshxona']);
});

it('oʻz rejasi bor qismda devor uchi faqat shu qismda suriladi', () => {
  const x = R(`let S = BP.apply(K.bosh(), { a: 'devor+', l: 'L2', p: [9000, 0], r: [9000, 7000], erkin: 1 }); S = BP.apply(BP.apply(S, { a: 'qism', q: [4] }), { a: 'qismR', j: 2, oz: 1 });
    const Q = QM.modelQ(S, 4), id = Q.M.el.find(e => e.cat === 'wall' && e.level === 'L2' && e.type === 'P120').id, T = BP.apply(S, QM.belgila(S, 4, { a: 'devorU', id, uz: 5000 })), v = (Y, q) => { const M = QM.modelQ(Y, q), w = M.M.el.find(e => e.cat === 'wall' && e.level === 'L2' && e.type === 'P120'); return OQ.uzunligi(M, w.id).v; }; return [v(T, 2), v(T, 4)]`);
  expect(x).toEqual([6800, 5000]);
});
