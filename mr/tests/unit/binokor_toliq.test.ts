import { beforeAll, describe, expect, it } from 'vitest';
// @ts-ignore
import { readFileSync } from 'node:fs';
// @ts-ignore
import { createContext, runInContext } from 'node:vm';

/** Binokorda tahrirlangan bino Master rejada aynan oʻz koʻrinishida turadi: uni alohida oqim (public/binokor/ishchi.js) hisoblaydi.
    Bu yerda oʻsha faylning oʻzi, oʻzi chaqirgan modullar bilan, hujjatsiz (document) ishga tushiriladi. */
interface Toplam { t: string; c: string; P: Float32Array; N: Float32Array; K?: Uint8Array }
interface Javob { k: string; iz: string; G: Toplam[] | null }
const oqi = (f: string): string => readFileSync(`public/binokor/${f}`, 'utf8'); let J: (s: string) => any, sora: (m: { k: string; m: string; chek: number }) => Javob;
beforeAll(() => {
  const javob: Javob[] = [], c: any = createContext({ console: { ...console, warn() {} }, performance, postMessage: (x: Javob) => javob.push(x) }); c.self = c;
  c.importScripts = (...L: string[]) => L.forEach(u => runInContext(oqi(u.split('?')[0]), c, { filename: u })); runInContext(oqi('ishchi.js'), c); J = s => runInContext(s, c); sora = m => { javob.length = 0; c.onmessage({ data: m }); return javob[0]; };
  J(`var S0 = BP.sample(), Q = (S, ...L) => L.reduce((T, op) => BP.apply(T, op), S), yoz = S => ({ k: MRU.izi(S), m: JSON.stringify({ S }) }), shamol = { a: 'fasadT', r: { modul: { tur: 'qovurga', p: { qadam: 700, kop: 1700 } }, forma: { tur: 'tolqin', p: { soni: 2, egilish: 45 } }, rang: { tur: 'oq' } } }`);
});
const hisobla = (S: string, chek = 150_000): Toplam[] | null => { const { k, m } = J(`yoz(${S})`); return sora({ k, m, chek }).G; }, soni = (G: Toplam[]) => G.reduce((s, g) => s + g.P.length / 9, 0);
/** chetlari: oʻng tomon (x), koʻcha tomon va balandlik (y) */
const chet = (G: Toplam[]) => { const R = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]; for (const g of G) for (let i = 0; i < g.P.length; i += 3) for (let k = 0; k < 3; k++) { R[2 * k] = Math.min(R[2 * k], g.P[i + k]); R[2 * k + 1] = Math.max(R[2 * k + 1], g.P[i + k]); } return R; };
const bino = (S: string): { xl: number; xr: number; yl: number; yh: number; z: number } => J(`(() => { const S = ${S}, B = BP.bino(S), L = S.M.levels; return { xl: B.xl / 1000, xr: B.xr / 1000, yl: B.yl / 1000, yh: B.yh / 1000, z: L.reduce((s, l) => s + l.h, 0) / 1000 }; })()`);

describe('Binoning toʻliq koʻrinishi alohida oqimda', () => {
  it('uchburchaklar butun, oʻlchami binoniki: poldan tomgacha, tashqi devorlardan tashqariga faqat boʻrtmalar', () => {
    const G = hisobla('S0')!, B = bino('S0'), [x0, x1, y0, y1] = chet(G); expect(G.length).toBeGreaterThan(5); expect(soni(G)).toBeGreaterThan(2000); expect(soni(G)).toBeLessThan(150_000);
    for (const g of G) { expect(g.P.length % 9, g.t + g.c).toBe(0); expect(g.N.length).toBe(g.P.length); expect(g.c).toMatch(/^#[0-9a-f]{6}$/i); expect(g.P.every(Number.isFinite)).toBe(true); }
    expect(y0).toBeGreaterThan(-1); expect(y0).toBeLessThan(.05); expect(y1).toBeGreaterThan(B.z - .01); expect(x0).toBeGreaterThan(B.xl - 3); expect(x0).toBeLessThan(B.xl + .3); expect(x1).toBeLessThan(B.xr + 3); expect(x1).toBeGreaterThan(B.xr - .3);
  });
  it('fasad konstruktori va tom ham chiqadi: yuzalari koʻpayadi, soyasi bor', () => {
    const G = hisobla(`Q(S0, shamol, { a: 'tom', t: 'kapalak' })`)!; expect(soni(G)).toBeGreaterThan(soni(hisobla('S0')!)); expect(G.some(g => g.K && g.K.length * 3 === g.P.length)).toBe(true);
    const qiya = (L: Toplam[]) => { let n = 0; for (const g of L) for (let i = 0; i < g.P.length; i += 9) { const o = (g.P[i + 1] + g.P[i + 4] + g.P[i + 7]) / 3; if (o > bino('S0').z - .5 && Math.abs(g.N[i + 1]) > .8 && Math.abs(g.N[i + 1]) < .9995) n++; } return n; }; expect(qiya(hisobla('Q(S0, shamol)')!)).toBe(0); expect(qiya(G)).toBeGreaterThan(1);
  }, 60_000);
  it('qoʻshni seksiyaga tegib turgan tomonda boʻrtma ham, oyna ham yoʻq', () => {
    const erkin = hisobla('Q(OQ.yasa(), shamol)')!, G = hisobla(`Object.assign(Q(OQ.yasa(), shamol), { qosh: ['O'] })`)!, yuz = bino('OQ.yasa()').xr + .2;   // yuz — oʻng tomondagi tashqi devorning yuzi (devor oʻqi + 20 sm)
    expect(chet(erkin)[1]).toBeGreaterThan(yuz + 1); expect(chet(G)[1]).toBeLessThan(yuz + .05); expect(chet(G)[0]).toBeCloseTo(chet(erkin)[0], 2);   // chap tomondagi boʻrtma joyida
    const oyna = (L: Toplam[]) => L.reduce((n, g) => n + (g.t === 's' || g.t === 'o' ? [...g.N].filter((v, i) => i % 9 === 0 && v > .9).length : 0), 0); expect(oyna(erkin)).toBeGreaterThan(20); expect(oyna(G)).toBe(0);
  });
  it('L binoning uchi qoʻshniga tegib tursa, ichki hovli va ichki yon derazalari qoladi', () => {
    const L = `Q(OQ.yasa({ x: [6000, 6000, 6000, 6000, 6000], y: [6000, 6000, 6000], qavat: 5 }), { a: 'burchak', t: 'O' }, shamol)`, erkin = hisobla(L, 250_000)!, B = bino(L);
    /* oʻq boʻyicha (0 — x, 2 — hovli) qaragan oynalar yuzasi, tashqi devorga tegmaydiganlari */
    const oyna = (G: Toplam[], oq: 0 | 2, ichki: (x: number) => boolean) => { let n = 0; for (const g of G) if (g.t === 's' || g.t === 'o') for (let i = 0; i < g.P.length; i += 9) if (Math.abs(g.N[i + oq]) > .9 && ichki(g.P[i])) n++; return n; };
    const yon = oyna(erkin, 0, x => x > B.xl + 1 && x < B.xr - 1.5), G = hisobla(`Object.assign(${L}, { qosh: ['O'] })`, 250_000)!;
    expect(yon).toBeGreaterThan(0); expect(oyna(G, 0, x => x > B.xl + 1 && x < B.xr - 1.5)).toBeGreaterThan(yon * .8);
    expect(oyna(G, 2, () => true)).toBeGreaterThan(oyna(erkin, 2, () => true) * .8);
  }, 60_000);
  it('ogʻir fasad chegaraga sigʻmasa, yengilroq quriladi: bino fasadsiz qolmaydi, oʻlchami oʻzgarmaydi', () => {
    const S = 'Q(S0, shamol)', toliq = hisobla(S, 1e9)!, chek = Math.round(soni(toliq) * .8), G = hisobla(S, chek);
    expect(G).not.toBeNull(); expect(soni(G!)).toBeLessThanOrEqual(chek); expect(soni(G!)).toBeGreaterThan(soni(hisobla('S0', 1e9)!) * .5);
    chet(G!).forEach((v, i) => expect(Math.abs(v - chet(toliq)[i])).toBeLessThan(.5)); expect(hisobla(S, 1e9)!.length).toBe(toliq.length); expect(soni(hisobla(S, 1e9)!)).toBe(soni(toliq));
  }, 60_000);
  it('chegaradan oshsa ham, eskirgan yozuvda ham, buzuq yozuvda ham boʻsh javob keladi, toʻxtab qolmaydi', () => {
    expect(hisobla('S0', 100)).toBeNull(); const { k, m } = J('yoz(S0)'); expect(sora({ k: 'eski', m, chek: 150_000 })).toMatchObject({ k: 'eski', iz: k, G: null }); expect(sora({ k, m: '{buzuq', chek: 150_000 })).toEqual({ k, iz: '', G: null }); expect(sora({ k, m, chek: 150_000 }).G).not.toBeNull();
  });
  it('boʻsh loyihadan boshlangan bino ham chiqadi', () => { const G = hisobla('OQ.yasa()')!; expect(soni(G)).toBeGreaterThan(300); });
});
