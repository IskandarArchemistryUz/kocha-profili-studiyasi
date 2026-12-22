import { describe, it, expect } from 'vitest';
import { almash, pickVar, topish, type Hudud, type Own } from '../../src/bogshunos/hudud';
import type { Edit } from '../../src/bogshunos/edits';
import { frame } from '../../src/core/geo';
import type { LngLat } from '../../src/core/doc';
import type { BgData, BgFeat, BgSite, XY } from '../../src/bogshunos/types';
import { mrCandidates, mrCtx, mergeMr } from '../../src/bogshunos/frommr';
import { PROFILES, setUserProfiles } from '../../src/core/profiles';
import { etalon } from './bog_lib';

/** 22.12.2026 (egasi: «Hovlidagi besh xato»): har hovlining oʻz tahrirlari va bitta faol variant */
type St = Own & { site: Hudud['site'] | null; hud?: Hudud[] };
const O: LngLat = [69.28, 41.31];
/** O dan metrda berilgan halqa (LngLat) */
const halqa = (r: XY[]): LngLat[] => r.map(p => frame(O).toGeo(p) as LngLat);
/** 40 × 60 m hovli, markazi O dan dx, dy metr narida */
const hovli = (dx: number, dy = 0, h = 60): LngLat[] => halqa([[dx - 20, dy - 30], [dx + 20, dy - 30], [dx + 20, dy - 30 + h], [dx - 20, dy - 30 + h]]);
const skameyka: Edit = { t: 'furn', id: 'skameyka', p: [3, 4], a: 0 }, daraxt: Edit = { t: 'tree', p: [1, 2] };
/** sahifadagi hudud tanlash (main.ts setSite) bilan bir xil tartib */
const ot = (S: St, src: string | undefined, ring: LngLat[]): St => { const r = almash(S, src, ring), F = frame(r.o); return { ...S, ...r.own, site: { ...(r.eski ?? { name: 'yangi', kind: 'turarjoy' } as BgSite), src, origin: r.o, boundary: ring.map(q => F.toLocal(q) as XY) } }; };
const D4 = (): St => ({ ...ot({ chosen: 'C', site: null }, 'MR hovli:3', hovli(0)), edits: [skameyka] });

describe('4 · har hovlining oʻz tahrirlari', () => {
  it('bir hovlidagi tahrir boshqa hovlida chiqmaydi, qaytilganda oʻz joyida turadi', () => {
    const a = ot(D4(), 'MR hovli:1', hovli(80));
    expect(a.edits ?? []).toEqual([]);
    const b = ot({ ...a, edits: [daraxt] }, 'MR hovli:3', hovli(0));
    expect(b.edits).toEqual([skameyka]);
    expect(ot(b, 'MR hovli:1', hovli(80)).edits).toEqual([daraxt]);
  });
  it('Master rejada blok raqami siljisa, tahrir raqam emas, joy boʻyicha topiladi', () => {
    const a = ot(D4(), 'MR hovli:1', hovli(80));
    expect(ot(a, 'MR hovli:4', hovli(2, 3)).edits).toEqual([skameyka]);        // oʻsha hovli, endi 4-raqam
    expect(ot(a, 'MR hovli:3', hovli(0, 70)).edits ?? []).toEqual([]);         // 3-raqam endi boshqa hovli
  });
  it('hovli shakli oʻzgarsa, tahrirlar joyidan qimirlamaydi: koordinata boshi oʻzgarmaydi', () => {
    const o = D4().site!.origin, burchak: XY[] = Array.from({ length: 24 }, (_, i) => [20 - 5 + 5 * Math.cos(i * Math.PI / 46), 30 - 5 + 5 * Math.sin(i * Math.PI / 46)]);
    const kalta = ot(ot(D4(), 'MR hovli:1', hovli(80)), 'MR hovli:3', hovli(0, 0, 36));        // bino hovliga kirib kelgan
    expect(kalta.edits).toEqual([skameyka]); expect(kalta.site!.origin).toEqual(o);
    const yoy = ot(D4(), 'MR hovli:3', halqa([[-20, -30], [20, -30], ...burchak, [-20, 30]]));   // hudud almashmagan, bitta burchagi yoy boʻlgan
    expect(yoy.edits).toEqual([skameyka]); expect(yoy.site!.origin).toEqual(o);
  });
  it('hovli va uning butun bloki — boshqa-boshqa hudud', () => {
    expect(ot(D4(), 'MR blok:3', hovli(1)).edits ?? []).toEqual([]);
    expect(ot(D4(), undefined, hovli(1)).edits ?? []).toEqual([]);
  });
  it('kesim chizigʻi, aksonometriya, texnik shart va elementlar soni ham hududniki', () => {
    const kl = [{ name: 'A', a: [0, 0] as XY, b: [9, 9] as XY }], prog = { piknik: 2 }, tu = [{ kind: 'suv', p: [5, 5] }] as unknown as Own['tu'], akso = [{ title: 'Kirish' }] as unknown as Own['akso'];
    const a = ot({ ...D4(), kl, prog, tu, akso }, 'MR hovli:1', hovli(80));
    expect([a.kl, a.prog, a.tu, a.akso]).toEqual([undefined, undefined, undefined, undefined]);
    const b = ot(a, 'MR hovli:3', hovli(0));
    expect([b.kl, b.prog, b.tu, b.akso]).toEqual([kl, prog, tu, akso]);
  });
  it('hududning oʻz sozlamalari (nomi, turi, saqlanadigan haykal) ham qaytadi', () => {
    const a = D4(); a.site = { ...a.site!, name: 'Chinorli hovli', kind: 'xiyobon', keepPts: [{ p: [4, 4], name: 'Haykal' }] };
    const b = ot(a, 'MR hovli:1', hovli(80)); expect([b.site!.name, b.site!.keepPts]).toEqual(['yangi', undefined]);
    const c = ot(b, 'MR hovli:3', hovli(0)).site!; expect([c.name, c.kind, c.keepPts]).toEqual(['Chinorli hovli', 'xiyobon', [{ p: [4, 4], name: 'Haykal' }]]);
  });
});

describe('5 · bitta faol variant', () => {
  it('variant almashtirilsa tahrirlar oʻchmaydi: har variantning oʻz roʻyxati bor', () => {
    let S: Own = { chosen: 'C', edits: [skameyka] };
    S = { ...S, ...pickVar(S, 'A') }; expect(S.chosen).toBe('A'); expect(S.edits).toEqual([]);
    S = { ...S, edits: [daraxt] };
    S = { ...S, ...pickVar(S, 'C') }; expect(S.edits).toEqual([skameyka]);
    S = { ...S, ...pickVar(S, 'A') }; expect(S.edits).toEqual([daraxt]);
  });
  it('faol variant qayta tanlansa hech narsa oʻzgarmaydi', () => {
    const S: Own = { chosen: 'C', edits: [skameyka], ed: { A: [daraxt] } };
    expect({ ...S, ...pickVar(S, 'C') }).toEqual(S);
  });
  it('faol variant va uchala variant tahrirlari hovli bilan birga saqlanadi', () => {
    const S = D4(), A: St = { ...S, ...pickVar(S, 'A'), edits: [daraxt] };
    const b = ot({ ...ot(A, 'MR hovli:1', hovli(80)), chosen: 'B' }, 'MR hovli:3', hovli(0));
    expect(b.chosen).toBe('A'); expect(b.edits).toEqual([daraxt]);
    expect(pickVar(b, 'C').edits).toEqual([skameyka]);
  });
});

describe('6 · Master reja oʻzgarsa, Bogʻshunosdagi hovli ham yangilanadi', () => {
  const mu = etalon('etalon-mu'), bosh = (): BgData => ({ at: '', osm: [{ k: 'highway', v: 'residential', kind: 'ln', g: [[0, 0], [9, 9]], name: 'koʻcha', tags: {} } as BgFeat, { k: 'building', v: 'house', kind: 'pg', g: [[[[0, 0], [9, 0], [9, 9]]]], name: '', tags: {} } as BgFeat], trees: [], dem: null, pop: [], popSrc: '' });
  const mrdan = (d: BgData, k: string, v?: string) => d.osm.filter(f => f.tags?.src === 'Master reja' && f.k === k && (!v || f.v === v));
  it('saqlangan maʼlumotdagi yongʻin yoʻlagi va binolar Master rejaning hozirgi holatiga almashtiriladi', async () => {
    const c = mrCandidates(mu).find(x => x.id === 'hovli:0')!, F = frame(c.ring[0] as LngLat), X = (await mrCtx(mu, c.id))!, d = bosh();
    expect(mergeMr(d, X, F)).toBe(true);
    const n = d.osm.length, blds = mrdan(d, 'building').length; expect(blds).toBe(X.blds.length); expect(mrdan(d, 'mr', 'fire').length).toBeGreaterThan(0);
    expect(d.osm.filter(f => f.v === 'residential').length).toBe(1); expect(d.osm.some(f => f.v === 'house')).toBe(false);   // koʻcha qoladi, OSM uyi loyihada yoʻq
    const saqlangan = JSON.parse(JSON.stringify(d)) as BgData;
    expect(mergeMr(saqlangan, X, F)).toBe(false); expect(saqlangan.osm.length).toBe(n);                                       // oʻzgarish yoʻq — qayta hisob ham yoʻq
    // Master rejada bitta bino olib tashlandi, yoʻlak qisqardi
    const Y = { ...X, blds: X.blds.slice(1), yard: { ...X.yard!, fire: X.yard!.fire.map(pg => pg.map(r => r.slice(0, -1))) } };
    expect(mergeMr(saqlangan, Y, F)).toBe(true); expect(mrdan(saqlangan, 'building').length).toBe(blds - 1); expect(saqlangan.osm.length).toBe(n - 1);
  }, 60_000);
  it('saqlangan hovli Master rejada joyi boʻyicha topiladi: raqami siljigan yoki chegarasi oʻzgargan boʻlsa ham', () => {
    const s = { ...D4().site! }, C = [{ id: 'hovli:3', ring: hovli(80) }, { id: 'hovli:4', ring: hovli(1, 0, 52) }, { id: 'blok:4', ring: hovli(0) }];
    expect(topish(C, s)?.id).toBe('hovli:4'); expect(topish([C[0], C[2]], s)).toBe(null);
  });
  it('loyihaning oʻz koʻcha profili hisobga olinadi: hovlilar Master rejadagi bilan bir xil chiqadi', () => {
    const doc = structuredClone(mu), base = PROFILES.find(p => p.id === doc.streets[0].profile)!;
    doc.profiles = [{ ...base, id: 'mening-kocham', parts: base.parts.map(p => ({ ...p, w: p.w * 1.5 })) }]; doc.streets.forEach(q => { q.profile = 'mening-kocham'; });
    setUserProfiles(doc.profiles); const kutilgan = mrCandidates(doc).map(c => [c.id, +c.ha.toFixed(4)]);
    setUserProfiles([]);   // Bogʻshunos — alohida sahifa: Master reja xotirasi unda yoʻq
    expect(mrCandidates(structuredClone(doc)).map(c => [c.id, +c.ha.toFixed(4)])).toEqual(kutilgan); setUserProfiles([]);
  });
});
