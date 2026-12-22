/**
 * 22.12.2026 (egasi: «DBN tanlansa ShNQ dan hech narsa ishlamasin»; reyestr 61) — Bogʻshunos Ukraina loyihasida:
 * maydonchadan uygacha, yongʻin yoʻli, ekish va tarmoq masofalari DBN jadvallaridan; yozuvlarda va albomda Oʻzbekiston hujjati yoʻq.
 * Hovlilar — etalon loyihalardan, toʻplami UA ga almashtirilgan; yonida Oʻzbekiston toʻplami nazorat sifatida.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { etalon, hovli, halqaHalqa, nuqtaHalqa, type Hovli } from './bog_lib';
import { applyEdits, applyTreeEdits, type Edit } from '../../src/bogshunos/edits';
import { blockRing, bldNeed, uaGap, ELEM } from '../../src/bogshunos/dastur';
import { plant, joy } from '../../src/bogshunos/planting';
import { nets, netLim, lampTree, NKS } from '../../src/bogshunos/nets';
import { buildAlbom, type AlbomSrc } from '../../src/bogshunos/albom';
import { qc } from '../../src/bogshunos/nazorat';
import { parkNorm } from '../../src/bogshunos/parknorm';
import { mpolyDist } from '../../src/bogshunos/masofa';
import { distLine } from '../../src/bogshunos/grid';
import { UA_GAP, UA_PLANT } from '../../src/core/uanum';
import type { Project } from '../../src/core/doc';
import type { XY } from '../../src/bogshunos/types';

const V3 = ['A', 'B', 'C'] as const, UZ_RE = /ShNQ|SHNQ|QMQ|KMK|SanQvaN|SNiP|\d-band|\d-jadval/;
const ua = (d: Project): Project => ({ ...d, settings: { ...d.settings, normSet: 'UA' } });
const uygacha = (h: Hovli, p: XY) => Math.min(...h.uylar.map(u => nuqtaHalqa(p, u)));
let U: Hovli[], Z: Hovli[];   // UA va UZ toʻplamidagi bir xil hovlilar: Yangi Toshkent D-2, D-4, Mirzo Ulugʻbek D-1
beforeAll(async () => {
  const yt = etalon('etalon-yt'), mu = etalon('etalon-mu'), H = [[yt, 'hovli:1'], [yt, 'hovli:3'], [mu, 'hovli:0']] as [Project, string][];
  U = []; Z = []; for (const [d, id] of H) { U.push(await hovli(ua(d), id)); Z.push(await hovli(d, id)); }
}, 120_000);
const albomi = (h: Hovli) => buildAlbom({ site: h.site, data: h.data, C: h.C, A: h.A, cls: h.cls, D: h.DO, chosen: 'C', date: '22.12.2026' } as AlbomSrc);

describe('Bogʻshunos UA: qiymatlar DBN jadvallaridan', () => {
  it('maydonchadan uygacha — ДБН Б.2.2-12:2019, табл. 6.4 (sport 10–40 m, it sayri 40 m); jadvalda yoʻgʻi — andoza', () => {
    expect(UA_GAP).toEqual({ sport: 10, it: 40, andoza: 10 });
    expect((['workout', 'streetbol', 'it_maydon', 'bolalar_k', 'kattalar_m'] as const).map(k => bldNeed(k, true))).toEqual([10, 25, 40, 10, 10]);
    expect((['workout', 'it_maydon', 'bolalar_k', 'kattalar_m'] as const).map(uaGap)).toEqual([10, 40, 0, 0]);
    expect(bldNeed('kattalar_m')).toBe(6);   // Oʻzbekiston: 4-jadval
  });
  it('daraxt va buta — ДБН В.2.3-5:2018, табл. 11.1: devor 5 / 1 m, qatnov qismi 3 / 0,5 m, yoʻlak 0,7 / 0,5 m', () => {
    expect(UA_PLANT).toEqual({ tree: [5, 3, 0.7], bush: [1, 0.5, 0.5] });
  });
  it('tarmoqlar — daraxtgacha табл. 11.1 (hammasi 2 m, ustun 3 m), binogacha ДБН Б.2.2-12:2019, дод. И.1', () => {
    expect(NKS.map(k => netLim(k, true).tree)).toEqual([2, 2, 2, 2, 2, 2]); expect([lampTree(true), lampTree()]).toEqual([3, 4]);
    expect(Object.fromEntries(NKS.map(k => [k, netLim(k, true).bld]))).toEqual({ suv: 5, kanal: 3, sugorish: 5, elektr: 0.6, aloqa: 0.6, yomgir: 3 });
    expect(netLim('kanal').tree).toBe(1.5);   // Oʻzbekiston: 35-jadval
  });
});

describe('Bogʻshunos UA: hovlida ishlashi', () => {
  it('avtomat joylangan element uydan DBN masofasida; sigʻmaganining sababi ham DBN bilan', () => {
    for (const h of U) for (const v of V3) {
      for (const b of h.DO[v].V.blocks ?? []) expect(Math.min(...h.uylar.map(u => halqaHalqa(blockRing(b), u))), `${h.site.name} ${v} ${ELEM[b.el].n}`).toBeGreaterThanOrEqual(bldNeed(b.el, true) - 0.05);
      for (const m of h.DO[v].V.miss ?? []) expect(m.why).not.toMatch(UZ_RE);
    }
  });
  it('yangi daraxt devordan ≥ 5 m; baland daraxt uchun 10 m qoidasi (SanQvaN) UA da ishlamaydi, UZ da ishlaydi', () => {
    const baland = (H: Hovli[]) => H.flatMap(h => V3.flatMap(v => plant(h.C, h.A, h.DO[v], h.cls).trees.filter(t => /^Д[12]/.test(t.sp.size)).map(t => Math.min(...h.uylar.map(u => nuqtaHalqa(t.p, u))))));
    for (const h of U) for (const v of V3) for (const t of plant(h.C, h.A, h.DO[v], h.cls).trees) expect(uygacha(h, t.p)).toBeGreaterThanOrEqual(4.95);
    expect(Math.min(...baland(U))).toBeLessThan(9.9); expect(Math.min(...baland(Z))).toBeGreaterThanOrEqual(9.95);
  });
  it('yoʻl bilan bino orasida daraxt yoʻq (п. 15.3.7) — yoʻl binodan 11 m gacha', () => {
    let bor = 0;
    for (const h of U.filter(x => x.C.fireV?.length)) { const J = joy(h.C, h.DO.C.V); bor++; for (const v of V3) for (const t of plant(h.C, h.A, h.DO[v], h.cls).trees) expect(J.oraliq(t.p)).toBe(false); }
    expect(bor).toBeGreaterThan(0);
  });
  it('chizilgan qator va tirik devor: daraxt yongʻin yoʻlidan ≥ 3 m, buta devordan ≥ 1 m', () => {
    const chiz = (h: Hovli) => { const b = h.C.boundary, xs = b.map(p => p[0]), ys = b.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const E: Edit[] = []; for (let y = y0 + 1; y < y1; y += 4) E.push({ t: 'row', g: [[x0, y], [x1, y]], s: 1 }, { t: 'hedge', g: [[x0, y + 2], [x1, y + 2]] });
      const DO = applyEdits(h.C, h.DO.C, E), P0 = plant(h.C, h.A, DO, h.cls), P = applyTreeEdits(h.C, P0, E, DO), L = DO.V.prog.yongin ?? [], yol = (p: XY) => Math.min(...DO.V.paths.map(q => distLine(p, q.g) - q.w / 2));
      return { t: P.trees.slice(P0.trees.length).map(q => [uygacha(h, q.p), mpolyDist(q.p, L), yol(q.p)]), s: P.shrubs.slice(P0.shrubs.length).map(q => [uygacha(h, q.p), mpolyDist(q.p, L), yol(q.p)]) }; };
    const k = U.findIndex((h, i) => h.C.fireV?.length && Z[i].C.fireV?.length); expect(k).toBeGreaterThanOrEqual(0);   // yongʻin yoʻli ikkala toʻplamda ham bor hovli
    const min = (a: number[][], i: number) => Math.min(...a.map(x => x[i])), u = chiz(U[k]), z = chiz(Z[k]);
    expect(u.t.length).toBeGreaterThan(20); expect(u.s.length).toBeGreaterThan(20);
    for (const i of [0, 1, 2]) { expect(min(u.t, i)).toBeGreaterThanOrEqual(UA_PLANT.tree[i] - 1e-6); expect(min(u.s, i)).toBeGreaterThanOrEqual(UA_PLANT.bush[i] - 1e-6); }
    expect(min(z.t, 1)).toBeLessThan(3); expect(min(z.s, 0)).toBeGreaterThanOrEqual(1.5); expect(min(u.s, 0)).toBeLessThan(1.5);   // usul nazorati: ikki toʻplam farq qiladi
  });
  it('kanalizatsiya va ustun masofasi trassa tekshiruviga yetib boradi', () => {
    const h = U[0], z = Z[0], run = (x: Hovli) => nets(x.C, x.A, x.DO.C, plant(x.C, x.A, x.DO.C, x.cls), x.data, 'turarjoy');
    const d = (n: ReturnType<typeof run>) => n.routes.filter(r => r.kind === 'kanal').flatMap(r => r.treeHits.map(t => t.d));
    for (const v of d(run(h))) expect(v).toBe(2); for (const v of d(run(z))) expect(v).toBe(1.5);
  });
});

describe('Bogʻshunos UA: yozuvlarda Oʻzbekiston hujjati yoʻq', () => {
  const rows = (h: Hovli, E: Edit[] = [], norm = true) => V3.flatMap(v => qc(h.C, h.A, E.length ? applyEdits(h.C, h.DO[v], E) : h.DO[v], { ...(norm ? { norm: parkNorm(h.site, true) } : {}), hovli: true, pop: h.pop, pods: h.pods }));
  it('tekshiruv qatorlari — toʻplam berilmay chaqirilsa ham', () => {
    for (const h of U) for (const n of [true, false]) { const R = rows(h, [], n); expect(R.length).toBeGreaterThan(20); expect(R.flatMap(r => [r.k, r.v, r.n ?? '']).filter(s => UZ_RE.test(s))).toEqual([]); }
    expect(rows(Z[0]).some(r => UZ_RE.test(r.n ?? ''))).toBe(true);   // usul nazorati
  });
  it('albom varaqlari (hamma varaq, SVG matni)', () => {
    const matn = (h: Hovli) => albomi(h).flatMap(s => [s.title, ...[...s.svg.matchAll(/>([^<>]+)</g)].map(m => m[1])]);
    for (const h of U) { const M = matn(h); expect(M.length).toBeGreaterThan(300); expect([...new Set(M.filter(s => UZ_RE.test(s)))]).toEqual([]); expect(M.some(s => /ДБН В\.2\.3-5:2018/.test(s))).toBe(true); }
    expect(matn(Z[0]).some(s => UZ_RE.test(s))).toBe(true);
  }, 60_000);
  it('ukrain tilida: yongʻin yoʻli, binogacha masofa va sigʻmagan element sababi toʻliq tarjimada', async () => {
    (globalThis as { document?: unknown }).document ??= { documentElement: {} };
    const I = await import('../../src/i18n'); await I.setLang('uk'); I.setCite('UA');
    try {
      const T = [...U.flatMap(h => rows(h, [{ t: 'blk-add', el: 'streetbol', p: h.uylar[0][0], a: 0 }]).filter(r => /^(Yongʻin-qutqaruv|Atrofdagi binolar)/.test(r.k)).flatMap(r => [r.k, r.n!])), ...U.flatMap(h => V3.flatMap(v => (h.DO[v].V.miss ?? []).map(m => m.why).filter(w => /^uylargacha/.test(w))))];
      expect(T.length).toBeGreaterThan(10); for (const x of T) { expect(I.tr(x)).not.toMatch(/[A-Za-zʻʼ]{3}/); expect(I.tr(x)).not.toMatch(/ШНК|ШНҚ|КМК|СанКваН/); }
    } finally { I.setCite('UZ'); await I.setLang('uz'); }
  });
});
