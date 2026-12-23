/**
 * 22.12.2026 — DBN 2-toʻplam, 1-qabul testi (egasi tasdiqladi: «Hammasi maʼqul»): binolar orasidagi yongʻin masofasi
 * tanlangan olovbardoshlik darajasi boʻyicha tekshiriladi — ДБН Б.2.2-12:2019, табл. 15.2 (чисельник), прим. 3 va 6.
 */
(globalThis as any).document = { documentElement: {}, title: '' }; (globalThis as any).localStorage = { getItem: () => null, setItem() {} };
import { describe, it, expect, afterAll } from 'vitest';
import { newMrProject, migrate, type Project } from '../../src/core/doc';
import type { Derived } from '../../src/core/derive';
import { frame, type XY } from '../../src/core/geo';
import { UA_RULES, uaLowFire } from '../../src/norms/ua';
import { tr, setLang, setCite, LANGS } from '../../src/i18n/index';

const O: [number, number] = [30.52, 50.45], fr = frame(O);
type Uy = 'past' | 'baland';
/** Yonma-yon ikki bino, orasi `gap` m: past — ikki qavatli yakka uy, baland — 9 qavatli koʻp kvartirali uy */
function juft(gap: number, fireLow?: number, a: Uy = 'past', b: Uy = 'past'): Project {
  const p = newMrProject('t'), rect = (x: number) => ([[x, 0], [x + 10, 0], [x + 10, 12], [x, 12]] as XY[]).map(fr.toGeo);
  const uy = (id: string, x: number, t: Uy) => ({ id, footprint: rect(x), floors: t === 'past' ? 2 : 9, nonRes: 0, use: t === 'past' ? 'yakka' : 'turar' });
  return migrate({ ...p, origin: O, settings: { ...p.settings, normSet: 'UA', ...(fireLow != null ? { fireLow } : {}) }, buildings: [uy('a', 0, a), uy('b', 10 + gap, b)] } as never);
}
const fire = UA_RULES.find(r => r.id === 'ua-fire-152')!;
const run = (doc: Project) => fire.evaluate({} as Derived, doc);
const st = (...a: Parameters<typeof juft>) => run(juft(...a)).status;
const I_II = 0, III = 1, IIIa_V = 2;

describe('Yongʻin masofasi: ДБН Б.2.2-12:2019, табл. 15.2', () => {
  it('III daraja: 8 m — mos, 7 m — koʻrib chiqish (derazasiz devorda −20 %), 6 m — mos emas', () => {
    expect([8, 7, 6].map(g => st(g, III))).toEqual(['pass', 'review', 'fail']);
  });
  it('IIIа–V daraja: uylar orasi 15 m, yengillik yoʻq (прим. 3)', () => {
    expect([15, 14, 12.5, 6].map(g => st(g, IIIa_V))).toEqual(['pass', 'fail', 'fail', 'fail']);
    expect(st(14, 3)).toBe('fail');   // ShNQ sinfidan qolgan 4-qiymat ham IIIа–V deb olinadi
  });
  it('IIIа–V darajali uy boshqa darajadagi bino bilan: 10 m', () => {
    expect([10, 9].map(g => st(g, IIIa_V, 'past', 'baland'))).toEqual(['pass', 'fail']);
  });
  it('III darajali uy koʻp qavatli (I–II) bino bilan: 8 m', () => {
    expect([8, 7, 6].map(g => st(g, III, 'baland', 'past'))).toEqual(['pass', 'review', 'fail']);
  });
  it('I–II daraja va daraja tanlanmagan holat — avvalgidek 6 m', () => {
    expect([6, 5].map(g => st(g, I_II))).toEqual(['pass', 'review']);
    expect([6, 5].map(g => st(g))).toEqual(['pass', 'review']);
  });
  it('koʻp qavatli binolar orasi past uylar darajasiga bogʻliq emas', () => {
    expect([6, 5].map(g => st(g, IIIa_V, 'baland', 'baland'))).toEqual(['pass', 'review']);
  });
  it('talab ustunida qoʻllangan masofa, binolar xaritada koʻrsatiladi', () => {
    expect([undefined, III, IIIa_V].map(c => run(juft(20, c)).limit)).toEqual(['≥ 6 m', '≥ 8 m', '≥ 15 m']);
    const r = run(juft(7, III)); expect(r.value).toBe(1); expect(r.where?.bids).toEqual(['a', 'b']); expect(r.note).toContain('Eng tor joy: 7 m, talab 8 m.');
  });
  it('generator qoldiradigan masofa tekshiruvdan oʻtadi', () => {
    for (const c of [I_II, III, IIIa_V]) expect(st(uaLowFire({ settings: { fireLow: c } } as never), c)).toBe('pass');
  });
});

describe('Izoh: qaysi daraja olingani aytiladi', () => {
  afterAll(async () => { setCite('UZ'); await setLang('uz'); });
  it('tanlanmagan boʻlsa — taxmin ekani, tanlangan boʻlsa — daraja nomi', () => {
    expect(run(juft(20)).note).toMatch(/tanlanmagan.*TEKSHIRILMAGAN/);
    expect(run(juft(20, III)).note).toContain('Past uylar: III daraja'); expect(run(juft(20, III)).note).not.toContain('TEKSHIRILMAGAN');
    expect(run(juft(20, IIIa_V)).note).toContain('Past uylar: IIIа–V daraja');
    // прим. 5: tom qoplamasi va V daraja loyihada yoʻq — +20 % izohda aytiladi, son oʻzgarmaydi
    expect(run(juft(20)).note).toContain('masofa 20 % ortadi (примітка 5)'); expect(run(juft(20, I_II, 'baland', 'baland')).note).not.toContain('примітка 5');
  });
  it('10 tilda: tarjima bor, oʻzbekcha gap qolmaydi, jadval raqami va masofalar saqlanadi', async () => {
    const uz = [run(juft(20)), run(juft(20, III)), run(juft(7, III)), run(juft(6, III)), run(juft(12, IIIa_V)), run(juft(5, I_II)), run(juft(5, IIIa_V, 'baland', 'baland')), run(juft(9, IIIa_V, 'past', 'baland'))].map(r => r.note!);
    for (const { id } of LANGS) {
      await setLang(id); setCite('UA');
      for (const n of uz) {
        const o = tr(n); expect(o, id).toMatch(/15[.,]2/); expect(o, id).not.toMatch(/ShNQ|ШНК/);
        if (id !== 'uz') expect(o, id).not.toMatch(/uylar|daraja\b|olindi|devor|mumkin|joy:|masofa|talab /);
      }
      setCite('UZ');
    }
  });
});
