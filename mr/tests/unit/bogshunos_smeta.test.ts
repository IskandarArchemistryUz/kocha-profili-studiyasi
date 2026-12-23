import { describe, expect, it } from 'vitest';
import { PRICE0, mergePrices, smeta, type Smeta } from '../../src/bogshunos/cost';
import { PRICE0 as LAB } from '../../src/core/cost';
import { plant } from '../../src/bogshunos/planting';
import { nets, type Nets } from '../../src/bogshunos/nets';
import { fauna } from '../../src/bogshunos/fauna';
import { mrCandidates } from '../../src/bogshunos/frommr';
import type { Variant, XY } from '../../src/bogshunos/types';
import { applyEdits, type Edit } from '../../src/bogshunos/edits';
import { boglar, etalon, hovli, nuqtaHalqa, yuza, type Maydon } from './bog_lib';

/**
 * 22.12.2026 (egasi: «albom va smeta» prototipi) — qabul sinovi: smeta.
 * Satrlarning ≥ 80 % i narxli, har narxning manbasi, sanasi va oraligʻi bor; bir narsa ikki marta sanalmaydi; hovli tarmoqlari hovliga mos.
 */
type VK = 'A' | 'B' | 'C';
const VK: VK[] = ['A', 'B', 'C'];
const uz = (g: XY[]) => { let s = 0; for (let i = 1; i < g.length; i++) s += Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]); return s; };
const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const oqD = (p: XY, g: XY[]) => { let m = Infinity; for (let i = 1; i < g.length; i++) m = Math.min(m, segD(p, g[i - 1], g[i])); return m; };
const zich = (g: XY[], st = 1): { p: XY; a: number }[] => { const o: { p: XY; a: number }[] = []; for (let i = 1; i < g.length; i++) { const a = g[i - 1], b = g[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / st)), u = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let k = 0; k < n; k++) o.push({ p: [a[0] + (b[0] - a[0]) * (k + 0.5) / n, a[1] + (b[1] - a[1]) * (k + 0.5) / n], a: u }); } return o; };
/** boshqa kabel chizigʻi ≤ 2,5 m yonida, bir yoʻnalishda (± 25°) ketgan ulush — ikki marta sanalgan kabel. Uchidan 5 m gacha hisobga olinmaydi: chorrahada shoxlar baribir yonma-yon boshlanadi */
function qoshKabel(N: Nets): number {
  const L = N.routes.find(r => r.kind === 'elektr')!.lines, S = L.map(l => zich(l)); let q = 0, n = 0;
  S.forEach((s, i) => s.forEach((x, a) => { n++; if (a < 5 || a >= s.length - 5) return; if (S.some((t, j) => j !== i && t.some(y => Math.hypot(x.p[0] - y.p[0], x.p[1] - y.p[1]) < 2.5 && Math.abs(Math.sin(x.a - y.a)) < 0.42))) q++; }));
  return n ? q / 2 / n : 0;
}
/** har yoritkichga kabel yetadi (yoʻl eni ichida); kabel uchi yoritkichda, isteʼmolchida, manbada yoki boshqa kabelda tugaydi */
function kabelUch(N: Nets, nom: string) {
  const E = N.routes.find(r => r.kind === 'elektr')!, tugun = [...N.lamps.map(l => l.p), ...N.cons.filter(c => c.nets.includes('elektr')).map(c => c.p), E.src];
  for (const l of N.lamps) expect(Math.min(...E.lines.map(g => oqD(l.p, g))), `${nom}: ${l.tier} yoritkichi (${l.p.map(v => v.toFixed(1))}) kabeldan uzoq`).toBeLessThan(4.5);
  E.lines.forEach((g, i) => { for (const u of [g[0], g[g.length - 1]]) { const d = Math.min(...tugun.map(t => Math.hypot(t[0] - u[0], t[1] - u[1])), ...E.lines.map((h, j) => (j === i ? Infinity : oqD(u, h)))); expect(d, `${nom}: kabel uchi (${u.map(v => v.toFixed(1))}) hech narsaga ulanmagan`).toBeLessThan(2.5); } });
}
interface Hisob { nom: string; v: VK; H: Maydon; V: Variant; N: Nets; SM: Smeta }
function hisob(nom: string, H: Maydon, v: VK, hov: boolean): Hisob {
  const DO = H.DO[v], PL = plant(H.C, H.A, DO, H.cls), N = nets(H.C, H.A, DO, PL, H.data, H.site.kind, hov), F = fauna(H.C, DO, PL);
  return { nom: `${nom} ${v}`, v, H, V: DO.V, N, SM: smeta({ C: H.C, DO, PL, N, uya: F.boxes.length, hovli: hov }) };
}
const q = (S: Smeta, k: string) => S.lines.filter(l => l.k === k).reduce((s, l) => s + l.q, 0);
/** jami va narxsiz satrlar (nomi bilan) */
const narxsiz = (S: Smeta) => S.lines.filter(l => l.p == null).map(l => l.k);

describe('Smeta: narxlar kitobi', () => {
  it('har narxning manbasi, sanasi va oraligʻi bor, sotuvchi nomi yoʻq', () => {
    const N = PRICE0.filter(p => p.p != null); expect(N.length).toBeGreaterThan(45);
    for (const p of N) {
      expect(p.lo, p.k).toBeGreaterThan(0); expect(p.hi!, p.k).toBeGreaterThanOrEqual(p.lo!);
      expect(p.p!, p.k).toBeGreaterThanOrEqual(p.lo!); expect(p.p!, p.k).toBeLessThanOrEqual(p.hi!);
      expect(p.src, p.k).toMatch(/[a-z]+\.(uz|su|com)|Archemistry Lab narx bazasi/); expect(p.at, p.k).toMatch(/^20\d\d(-\d\d)?$/);
      expect(p.src, p.k).not.toMatch(/\bOOO\b|MCHJ|LLC|\bXK\b/);
    }
  });
  it('bitta kalit — bitta band', () => { const k = PRICE0.map(p => p.k); expect(k.length).toBe(new Set(k).size); });
  it('narxsiz band sababini aytadi', () => { for (const p of PRICE0.filter(p => p.p == null && ['favvora', 'wc', 'zina_rampa', 'f_shaxmat', 'f_stend'].includes(p.k))) expect(p.src, p.k).toMatch(/topilmadi/); });
  it('Master reja smetasida ham bor bandlar — oʻsha qiymatlar', () => {
    const L = (k: string) => LAB.find(p => p.k === k)!, B = (k: string) => PRICE0.find(p => p.k === k)!;
    const J: Record<string, string> = { yol_asosiy: 'hovli_qoplama', yol_ikkinchi: 'hovli_qoplama', z_maydon: 'hovli_qoplama', yol_velo: 'hovli_yongin', z_avto: 'hovli_yongin', z_xizmat: 'hovli_yongin', maysa: 'maysa', bolalar: 'maydoncha', sport: 'maydoncha', z_workout: 'maydoncha', yol_yugurish: 'maydoncha', daraxt_yirik: 'daraxt', jihoz_bolalar: 'jihoz_bolalar', jihoz_sport: 'jihoz_sport' };
    for (const [b, l] of Object.entries(J)) expect([b, B(b).lo, B(b).hi]).toEqual([b, L(l).lo, L(l).hi]);
    expect([B('yer').lo, B('yer').hi]).toEqual([L('yer_qazish').lo, L('yer_tokish').hi]);
  });
  it('yongʻin yoʻli narxi varaqdagi qatlamlardan: plitka va 40 sm asos (Master rejada asfalt, shuning uchun narxi alohida)', () => {
    const B = (k: string) => PRICE0.find(p => p.k === k)!, y = B('yol_servis'), pl = B('yol_ikkinchi'), a = B('asos');
    expect([y.lo, y.hi]).toEqual([pl.lo! + 0.4 * a.lo!, pl.hi! + 0.4 * a.hi!]); expect(y.t).toBe('T'); expect(y.n).toMatch(/plitka/); expect(y.src).not.toMatch(/asfalt/);
  });
  it('foydalanuvchi narxi ustun; saqlangan «narxsiz» yozuv kitob narxini yashirmaydi', () => {
    const B = mergePrices({ maysa: { p: 55000, src: 'pitomnik taklifi' }, kabel: { p: null, src: '' }, daraxt_yirik: { p: null, src: 'pitomnikdan soʻralsin' } }), g = (k: string) => B.find(p => p.k === k)!;
    expect(g('maysa')).toMatchObject({ p: 55000, lo: 55000, hi: 55000, src: 'pitomnik taklifi' });
    for (const k of ['kabel', 'daraxt_yirik']) expect(g(k)).toEqual(PRICE0.find(p => p.k === k));
  });
});

for (const f of ['etalon-yt', 'etalon-mu', 'etalon-olmaota']) describe(`Smeta: hovlilar (${f})`, async () => {
  const doc = etalon(f), L = mrCandidates(doc).filter(c => c.id.startsWith('hovli:'));
  const T: Hisob[] = []; for (const c of L) { const H = await hovli(structuredClone(doc), c.id); for (const v of VK) T.push(hisob(c.name, H, v, true)); }
  it('satrlarning kamida 80 foizi narxli', () => { for (const t of T) expect(t.SM.priced / t.SM.lines.length, `${t.nom}: narxsiz ${narxsiz(t.SM).join(', ')}`).toBeGreaterThanOrEqual(0.8); });
  it('jami oraliq bilan: past ≤ oʻrta ≤ yuqori, satrlar yigʻindisiga teng', () => { for (const { SM, nom } of T) { const s = (k: 'sumLo' | 'sum' | 'sumHi') => SM.lines.reduce((a, l) => a + (l[k] ?? 0), 0); expect(SM.lo, nom).toBeCloseTo(s('sumLo'), 0); expect(SM.tot, nom).toBeCloseTo(s('sum'), 0); expect(SM.hi, nom).toBeCloseTo(s('sumHi'), 0); expect(SM.lo).toBeLessThan(SM.tot); expect(SM.tot).toBeLessThan(SM.hi); } });
  it('takror satr yoʻq', () => { for (const { SM, nom } of T) expect(SM.lines.map(l => l.k).length, nom).toBe(new Set(SM.lines.map(l => l.k)).size); });
  it('avtomatik jamoat hojatxonasi va kanalizatsiya yoʻq', () => { for (const { SM, N, nom } of T) { expect(N.cons.filter(c => c.id.startsWith('wc')), nom).toEqual([]); expect(N.routes.some(r => r.kind === 'kanal'), nom).toBe(false); expect(q(SM, 'wc') + q(SM, 'kanal'), nom).toBe(0); } });
  it('ichimlik favvorasi maydonchaning ichida emas, yoʻl yonida', () => {
    for (const { N, V, H, nom } of T) for (const c of N.cons.filter(c => c.id.startsWith('fav') || c.id.startsWith('sfav'))) {
      const pad = [...H.C.playgrounds, ...H.C.pitches].flat().concat(V.prog.bolalar ?? [], V.prog.sport_yangi ?? []);
      expect(Math.min(...pad.map(pg => nuqtaHalqa(c.p, pg[0]))), `${nom} ${c.id}: maydonchagacha`).toBeGreaterThan(0.3);
      expect(Math.min(...pad.map(pg => nuqtaHalqa(c.p, pg[0]))), `${nom} ${c.id}: maydonchagacha`).toBeLessThan(4);
      const yol = Math.min(...V.paths.map(p => oqD(c.p, p.g) - p.w / 2), ...(V.prog.yongin ?? []).map(pg => nuqtaHalqa(c.p, pg[0])));
      expect(yol, `${nom} ${c.id}: yoʻlgacha`).toBeLessThan(6);
      expect(Math.min(...H.C.blds.flat().map(pg => nuqtaHalqa(c.p, pg[0])), Infinity), `${nom} ${c.id}: uy ichida`).toBeGreaterThan(0);
    } });
  it('kabel har yoritilgan yoʻl boʻylab bir marta, hamma yoritkichga yetadi, ortiqcha uchi yoʻq', () => { for (const { N, nom } of T) { const E = N.routes.find(r => r.kind === 'elektr')!; expect(qoshKabel(N), nom).toBeLessThan(0.04);
    kabelUch(N, nom);
    for (const c of N.cons.filter(c => c.nets.includes('elektr'))) expect(Math.min(...E.lines.map(l => oqD(c.p, l))), `${nom} ${c.id}`).toBeLessThan(4.5);
    expect(E.len, nom).toBeCloseTo(E.lines.reduce((s, l) => s + uz(l), 0), -1); } });
  it('yongʻin yoʻlagi avtomobil yuki koʻtaradigan qoplama narxida, piyoda maydoni narxida emas', () => { for (const { SM, V, nom } of T) { const y = yuza(V.prog.yongin ?? []); expect(Math.abs(q(SM, 'yol_servis') - y), nom).toBeLessThan(Math.max(3, y * 0.03)); const m = ['maydon', 'kattalar', 'xojalik'].reduce((s, k) => s + yuza(V.prog[k] ?? []), 0); expect(Math.abs(q(SM, 'z_maydon') - m), nom).toBeLessThan(Math.max(3, m * 0.03)); } });
  it('bolalar va sport maydonchasi: qoplama oʻz yuzasida, jihoz alohida satrda', () => { for (const { SM, V, nom } of T) { const b = yuza(V.prog.bolalar ?? []); expect(Math.abs(q(SM, 'bolalar') - b), nom).toBeLessThan(Math.max(3, b * 0.03)); if (b > 30) expect(q(SM, 'jihoz_bolalar'), nom).toBe(q(SM, 'bolalar')); const s = yuza(V.prog.sport_yangi ?? []) + yuza(V.prog.sport_mavjud ?? []); expect(Math.abs(q(SM, 'sport') - s), nom).toBeLessThan(Math.max(3, s * 0.03)); } });
  it('koʻkalamzor ulushi: faqat ekiladigan yer, maydoncha va yoʻlaksiz; tahrirdan keyin ham', () => {
    for (const { H, V, v, nom } of T) for (const W of [V, applyEdits(H.C, H.DO[v], [{ t: 'path-del', i: V.paths.length - 1 }] as Edit[]).V]) {
      const S = yuza([[H.site.boundary]]), band = ['bolalar', 'sport_mavjud', 'sport_yangi', 'kattalar', 'xojalik', 'yongin'].reduce((s, k) => s + yuza(W.prog[k] ?? []), 0) + yuza(W.pave ?? []);
      expect(Math.abs(W.m.greenPct - (S - band) / S * 100), `${nom}: ${W.m.greenPct} %, vektordan ${((S - band) / S * 100).toFixed(1)} %`).toBeLessThan(1.6);
      expect(Math.abs(W.m.hard + W.m.greenPct / 100 * S - S), `${nom}: qattiq yuza va koʻkalamzor yigʻindisi`).toBeLessThan(5);
    } });
}, 240000);

describe('Smeta: hovlida dastur elementi sifatida qoʻyilgan hojatxona', async () => {
  const doc = etalon('etalon-yt'), H = await hovli(doc, 'hovli:1'), DO = structuredClone({ ...H.DO.B }); const p = DO.V.paths[0].g[0];
  DO.V.blocks = [...(DO.V.blocks ?? []), { id: 'wc1', el: 'wc', p, a: 0, rule: 'qoʻlda' }] as never;
  it('isteʼmolchi boʻladi va kanalizatsiya chiziladi', () => { const N = nets(H.C, H.A, DO, null, H.data, H.site.kind, true); expect(N.cons.filter(c => c.id.startsWith('wc')).length).toBe(1); expect(N.routes.some(r => r.kind === 'kanal')).toBe(true); });
}, 60000);

describe('Smeta: bogʻlar', () => {
  const T: Hisob[] = boglar().flatMap(b => { const H = b.yukla(); return VK.map(v => hisob(b.name, H, v, false)); });
  it('satrlarning kamida 80 foizi narxli (21 reja boʻyicha oʻrtacha), hech bir rejada 70 foizdan past emas', () => { const p = T.reduce((s, t) => s + t.SM.priced, 0), n = T.reduce((s, t) => s + t.SM.lines.length, 0); expect(p / n, [...new Set(T.flatMap(t => narxsiz(t.SM)))].join(', ')).toBeGreaterThanOrEqual(0.8); for (const t of T) expect(t.SM.priced / t.SM.lines.length, `${t.nom}: ${narxsiz(t.SM).join(', ')}`).toBeGreaterThanOrEqual(0.7); });
  it('takror satr yoʻq', () => { for (const { SM, nom } of T) expect(SM.lines.length, nom).toBe(new Set(SM.lines.map(l => l.k)).size); });
  it('hojatxona, favvora va yoritkich bir satrda, jihoz roʻyxatidagi bilan ikki marta sanalmaydi', () => { for (const { SM, V, N, nom } of T) { const F = (id: RegExp) => (V.furn ?? []).filter(f => id.test(f.id)).length;
    for (const [k, id, n] of [['wc', /^wc_modul$/, N.cons.filter(c => c.id.startsWith('wc')).length], ['favvora', /^ichimlik/, N.cons.filter(c => /^s?fav/.test(c.id)).length], ['ustun', /^ustun_[34]$/, N.lamps.filter(l => l.kind === 'ustun').length]] as [string, RegExp, number][]) {
      expect(q(SM, k), `${nom} ${k}`).toBe(n); expect(n, `${nom} ${k}: roʻyxatdagisi hisobda`).toBeGreaterThanOrEqual(F(id)); expect(SM.lines.filter(l => l.k.startsWith('f_') && id.test(l.k.slice(2))), nom).toEqual([]); } } });
  it('jihozi alohida sanalgan maydonchaga «jihoz» satri yana qoʻshilmaydi', () => { for (const { SM, V, nom } of T) if ((V.furn ?? []).some(f => ['majmua', 'arg', 'karusel', 'qumdon'].includes(f.id))) expect(q(SM, 'jihoz_bolalar'), nom).toBe(0); });
  it('kabel har yoritilgan yoʻl boʻylab bir marta, hamma yoritkichga yetadi, ortiqcha uchi yoʻq', () => { for (const { N, nom } of T) { expect(qoshKabel(N), nom).toBeLessThan(0.04); kabelUch(N, nom); } });
}, 400000);
