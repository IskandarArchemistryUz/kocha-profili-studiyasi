import { afterEach, describe, it, expect } from 'vitest';
import { qamrov } from '../../src/core/qamrov';
import { sheetSvg, SHEET_DEFAULT, type SheetCtx, type SheetOpts } from '../../src/core/sheet';
import { cutSheet } from '../../src/core/streetcutsvg';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { profileById, setUserProfiles, type Profile } from '../../src/core/profiles';
import { familyById, paginate, type Material } from '../../src/chizmadon/autolayout';
import { buildAlbum } from '../../src/chizmadon/album';
import { projectMaterials, siteMaterials, type PlanMap, type PlanSrc } from '../../src/chizmadon/materials';
import { LEVELS, TARKIB_V, darajaTikla, inLevel } from '../../src/chizmadon/darajalar';
import { blankAuto, normDoc } from '../../src/chizmadon/model';
import { kesimPlan } from '../../src/chizmadon/albom/kesim';
import { kskArt, kskOpts, kskPlan, type KskIn } from '../../src/chizmadon/albom/kskesim';
import { ksFailed, ksIdle, ksStreetCached, onKsReady } from '../../src/kochasoz/kssection';

/** 22.12 (albom qolipi, birlashtirishdan oldingi kod koʻrigi): topilgan kamdan-kam holatlar */
const tr = (s: string) => s;
const rect = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const M = (o: Partial<Material> & Pick<Material, 'id' | 'role'>): Material => ({ name: o.id, title: o.id, visible: true, accent: null, scale: 1, render: () => '<g/>', ...o });
const VB: [number, number, number, number] = [0, 0, 100, 70];
const reja = (o: Partial<PlanMap> = {}): PlanMap => ({ svg: '<g/>', vb: VB, w: 100, h: 70, scale: 1000, ...o });
const mats = (plans: Partial<PlanSrc>[], sets = {}, seq = true) => projectMaterials({ plans } as unknown as Parameters<typeof projectMaterials>[0], sets, seq);
const guruh = (svg: string, id: string) => { const i = svg.indexOf(`id="${id}"`); return i < 0 ? '' : svg.slice(i, svg.indexOf('</g>', i)); };
function loyiha(): Project {
  const p = blankProject('Sinov'), fr = frame(p.origin), g = (r: XY[]) => r.map(fr.toGeo);
  return { ...p, site: { rings: [g(rect(-300, -300, 300, 300))] }, streets: [{ id: 's1', axis: g([[-200, 0], [200, 0]]), profile: 'turar-20' }] as Project['streets'], cuts: [{ id: 'c1', street: 's1', t: 200, label: 'A' }],
    buildings: [{ id: 'n', footprint: g(rect(-40, 30, 40, 46)), floors: 9, nonRes: 0, use: 'turar' }, { id: 's', footprint: g(rect(-40, -46, 40, -30)), floors: 5, nonRes: 0, use: 'turar' }] as Project['buildings'] };
}
const CTX: SheetCtx = { buildings: [], roads: [], rails: [], water: [], waterways: [], green: [], trees: [] };

describe('Xizmat radiusi qamrovi', () => {
  const yuza = (q: NonNullable<ReturnType<typeof qamrov>>) => q.flat().reduce((t, r) => t + r.reduce((a, p, i) => { const n = r[(i + 1) % r.length]; return a + p[0] * n[1] - n[0] * p[1]; }, 0) / 2, 0);
  it('400 obyekt: qotmaydi, bitta chegara chiqadi, qayta soʻralganda hisoblanmaydi', () => {
    const P = Array.from({ length: 400 }, (_, i): XY => [(i % 20) * 90 + (i * 37) % 23, Math.floor(i / 20) * 90 + (i * 53) % 29]), t0 = performance.now(), q = qamrov(P, 500)!, dt = performance.now() - t0;
    expect(q).toHaveLength(1); expect(dt, `${Math.round(dt)} ms`).toBeLessThan(1500);
    expect(qamrov(P, 500), 'shu roʻyxat uchun saqlangan').toBe(q); expect(qamrov(P, 300)).not.toBe(q);
  });
  it('bir joydagi takror nuqtalar bitta; uzoqdagilar alohida chegara; roʻyxat boʻsh — boʻsh', () => {
    const bir = qamrov([[0, 0]], 100)!, uch = qamrov([[0, 0], [0.2, 0.1], [0, 0]], 100)!; expect(yuza(uch)).toBeCloseTo(yuza(bir), 3);
    expect(qamrov([[0, 0], [1000, 0]], 100)).toHaveLength(2); expect(qamrov([], 100)).toEqual([]);
  });
  it('ramkadan tashqaridagi maktab ham qamrovga kiradi', () => {
    const svc = [{ id: 'maktab', name: 'Maktab', r: 1000, rTxt: '1000 m', share: 1, segs: [], src: [[3000, 0]] as XY[], dem: [] }], o: SheetOpts = { ...SHEET_DEFAULT, kind: 'xizmat', svc: 'maktab', show: { ...SHEET_DEFAULT.show } };
    const yaqin = sheetSvg(loyiha(), { ...CTX, svc: [{ ...svc[0], src: [[0, 0]] as XY[] }] }, o); expect(guruh(yaqin.svg, 'Xizmat_radiusi')).toContain('<path');
    const uzoq = sheetSvg(loyiha(), { ...CTX, svc }, o); expect(guruh(uzoq.svg, 'Xizmat_obyektlari'), 'maktab ramkadan tashqarida').not.toContain('<circle'); expect(guruh(uzoq.svg, 'Xizmat_radiusi')).toContain('<path');
  });
});

describe('Koʻcha profili va kesim masshtabi', () => {
  it('Koʻchasozda oʻzgartirilgan profil (nomi oʻsha) rejada darhol koʻrinadi', () => {
    const a = loyiha(), prof = { ...profileById('turar-20'), id: 'mening', name: 'Mening koʻcham' } as Profile, o: SheetOpts = { ...SHEET_DEFAULT, kind: 'bosh', show: { ...SHEET_DEFAULT.show } };
    a.streets = a.streets.map(s => ({ ...s, profile: 'mening' })); a.profiles = [prof];
    const b = { ...a, profiles: [{ ...prof, parts: prof.parts.map(p => (p.k === 'yashil' ? { ...p, w: p.w + 4 } : p)) }] };
    // ilovada profillar roʻyxatini loyiha ombori (core/store) yangilab turadi
    const chiz = (d: Project) => { setUserProfiles(d.profiles); try { return sheetSvg(d, CTX, o).svg; } finally { setUserProfiles([]); } };
    const A = chiz(a), B = chiz(b); expect(B).not.toBe(A); expect(chiz(a)).toBe(A);
  });
  it('katak kattaroq boʻlsa (A2) kesim shu katak uchun qayta tuziladi — «M 1:N» qogʻozda toʻgʻri', () => {
    const d = loyiha(), K = kskPlan(d, 'c1', tr)!, S = kesimPlan(d, null, 'yoʻq', tr); expect(S).toBeNull();
    expect(K.mm, '1 mm — necha px').toBeCloseTo(K.vb[2] / K.w, 3);
    const A2 = { w: 560, h: 330 }, K2 = kskPlan(d, 'c1', tr, A2)!; expect(K2.mm).toBeCloseTo(K2.vb[2] / K2.w, 3); expect(K2.w).toBeCloseTo(A2.w, 0);
    const sorov: unknown[] = [], m = mats([{ id: 'p:cut:c1', name: 'Kesim', on: true, role: 'section' as never, get: f => { sorov.push(f); return kskPlan(d, 'c1', tr, f as never); } }])[0];
    m.render!({ x: 0, y: 0, ...A2 }, { u: 1.4, P: {} } as never, false); expect(sorov).toContainEqual(A2);
  });
});

describe('Maʼlumoti yoʻq yoki hali kelmagan rejalar', () => {
  const svc = (id: string, m: () => PlanMap | null): Partial<PlanSrc> => ({ id: `p:plan:svc:${id}`, name: id, on: true, get: m });
  it('hali yuklanmagan (kut) — belgilangan, varagʻi yoʻq; kelgach varagʻi chiqadi; topilmagan — oʻchiq', () => {
    let keldi = false; const P = [svc('maktab', () => reja(keldi ? {} : { empty: true, kut: true })), svc('metro', () => reja({ empty: true }))];
    const [a, b] = mats(P); expect([a.visible, a.skip, a.kut!(), a.has!()]).toEqual([true, true, true, false]); expect([b.visible, b.kut!()]).toEqual([false, false]);
    expect(paginate(familyById('la'), mats(P)).pages).toHaveLength(0);
    keldi = true; const Q = mats(P); expect([Q[0].visible, !!Q[0].skip]).toEqual([true, false]); expect(paginate(familyById('la'), Q).pages.map(p => [...p.assign.values()][0].id)).toEqual(['p:plan:svc:maktab']);
  });
  it('avval saqlangan albomda yoqilgan boʻlsa ham boʻsh varaq chiqmaydi; oʻz rasmi qoʻyilgani esa qoladi', () => {
    const P = [svc('metro', () => reja({ empty: true }))]; expect(mats(P, { 'p:plan:svc:metro': { visible: true } })[0].skip).toBe(true);
    expect(mats(P, { 'p:plan:svc:metro': { visible: true, src: 'data:image/png;base64,AA' } })[0].skip).toBeUndefined();
    expect(mats(P, {}, false)[0], 'boshqa maketlarda avvalgidek').toMatchObject({ visible: true }); expect(mats(P, {}, false)[0].skip).toBeUndefined();
  });
});

describe('«Hudud va iqlim» varagʻi', () => {
  it('kun uzunligi quyosh yoʻli ichida, harorat diagrammasi yoqilsa — oʻz varagʻida (yoʻqolmaydi)', () => {
    const S = siteMaterials(() => ({}) as never, { temp: { visible: true } }), P = paginate(familyById('la'), [M({ id: 'p:page:a:hud', role: 'page' }), ...S]);
    expect(P.pages.map(p => p.page.id)).toEqual(['la-hudud', 'la-sahifa']);
    expect(P.pages[0].incl).toEqual(expect.arrayContaining(['loc0', 'loc1', 'loc2', 'legend', 'day'])); expect(P.pages[0].incl).not.toContain('temp');
    expect([...P.pages[1].assign.values()].map(m => m.id)).toEqual(['temp']); expect(P.left).toEqual([]);
  });
});

describe('Jadval: chap ustun faqat «Reja va jadval» varagʻida', () => {
  const rows = [['Yashil balans', 'maydon', 'ulush'], ...Array.from({ length: 5 }, (_, i) => [`Qator ${i + 1}`, `${i + 1} ga`, `${i * 7 + 1} %`])];
  const tb = (n = 3) => ({ id: 'p:yashilbal', name: 'Yashil balans jadvali', title: 'JADVAL NOMI', rows: () => rows.map(r => [...r, 'x', 'oxirgi'].slice(0, n)), free: true });
  const chiz = (fam: string, n = 3) => { const A = buildAlbum({ fam: familyById(fam), fmt: familyById(fam).formats[0], pal: 'arch', mats: mats([{ id: 'p:plan:yashil', name: 'Yashil balans', on: true, get: () => reja(), table: tb(n) as never }], {}, !!familyById(fam).seq), R: null } as never); return A.pages.map(p => p.svg).join(''); };
  it('«Loyiha albomi»: sarlavhasiz tor jadval, hamma ustuni bilan', () => { const s = chiz('la'); expect(s).not.toContain('JADVAL NOMI'); for (const t of ['1 ga', '29 %']) expect(s).toContain(t); });
  it('boshqa maketda tor katakdagi jadval avvalgidek: sarlavhasi bor', () => {
    const m = mats([{ id: 'p:plan:yashil', name: 'Yashil balans', on: true, get: () => reja(), table: tb(5) as never }], {}, false).find(x => x.id === 'p:yashilbal')!;
    const s = m.render!({ x: 0, y: 0, w: 60, h: 120 }, { u: 1, P: {} } as never, false); expect(s).toContain('JADVAL NOMI'); expect(s, 'oxirgi ustun').toContain('oxirgi');
  });
});

describe('Koʻcha kesimi chizilmasa', () => {
  const eski = (globalThis as { document?: unknown }).document;
  afterEach(() => { (globalThis as { document?: unknown }).document = eski; });
  it('«chizilmoqda…» yozuvi abadiy qolmaydi: xabar keladi, varaqda va albomda «chizilmadi», darrov qayta urinilmaydi', async () => {
    (globalThis as { document?: unknown }).document = {};   // brauzer bor, lekin Koʻchasoz taxtasi qurilmaydi
    const d = loyiha(), p = profileById('turar-20'), K: KskIn = { profile: p, left: null, right: null }; let xabar = 0; const off = onKsReady(() => { xabar++; });
    expect(ksStreetCached(p)).toBeNull(); expect(kskArt(K, { w: 600, h: 300, mm: 2.8, tr, uid: 'q' }).svg).toContain('data-ks-wait'); expect(cutSheet(d, 'c1', tr, 380, 250).body(0, 0, 380, 250)).toContain('data-ks-wait');
    expect(await ksIdle()).toBe(true); expect(xabar).toBeGreaterThan(0); expect(ksFailed(p)).toBe(true); expect(ksFailed(p, kskOpts(K))).toBe(true);
    for (const s of [kskArt(K, { w: 600, h: 300, mm: 2.8, tr, uid: 'q' }).svg, cutSheet(d, 'c1', tr, 380, 250).body(0, 0, 380, 250)]) { expect(s).toContain('Koʻcha kesimi chizilmadi'); expect(s).not.toContain('data-ks-wait'); expect(s, 'oʻrniga sxema yoʻq').not.toMatch(/data-cut-ks|<use/); }
    expect(await ksIdle(), 'qayta urinish navbatga qoʻyilmagan').toBe(false); off();
  });
});

describe('Saqlangan albomning darajasi', () => {
  const ID = ['p:axo:fasad', 'p:axo:oq', 'p:axo:yirik', 'p:axo:kontekst', 'p:axo:qavatlilik', 'p:axo:figura', 'p:page:a:muq', 'p:page:a:xul', 'p:page:a:hud', 'p:page:a:tik', 'p:page:a:pul', 'p:page:a:joy', 'p:page:a:huq', 'p:page:a:kocha', 'p:page:a:kv', 'p:plan', 'p:plan:bosh', 'p:plan:cheklov', 'p:plan:fn', 'p:plan:yashil', 'p:yashilbal', 'p:plan:qavat',
    'p:plan:relyef', 'p:plan:shamol', 'p:plan:landshaft', 'p:plan:svc:maktab', 'p:plan:svc:metro', 'p:plan:svc:savdo', 'p:tik', 'p:norm', 'p:cut:c1', 'p:apt:b1', 'loc0', 'loc1', 'loc2', 'legend', 'pass', 'sun', 'izoh', 'day', 'temp'];
  const T = ID.map(id => ({ id, visible: true })), YANGI = new Set(['p:axo:yirik', 'p:page:a:hud']), bor = () => true, L = (id: string) => LEVELS.find(l => l.id === id)!;
  /** eski versiyada daraja tanlab saqlangan holat: yangi materiallar yoʻq, quyosh yoʻli oʻchiq */
  const eski = (id: string, ozgartir: Record<string, boolean> = {}) => ({ ...Object.fromEntries(T.filter(m => !YANGI.has(m.id)).map(m => [m.id, { visible: m.id !== 'sun' && inLevel(L(id), m) }])), ...Object.fromEntries(Object.entries(ozgartir).map(([k, v]) => [k, { visible: v }])) }) as Record<string, { visible?: boolean }>;
  const yakun = (s: Record<string, { visible?: boolean }>) => { const q = darajaTikla(T, s, bor); return T.filter(m => q[m.id] ?? s[m.id]?.visible ?? true).map(m => m.id); };
  for (const id of ['yengil', 'tia', 'batafsil']) it(`${id}: yangi versiyada tanlangan albom bilan bir xil tarkib`, () => { expect(yakun(eski(id))).toEqual(T.filter(m => inLevel(L(id), m)).map(m => m.id)); });
  it('Yengil albomga aksonometriyaning yirik boʻlagi qoʻshilmaydi, TIA ga qoʻshiladi (loyihada boʻlsa)', () => {
    expect(darajaTikla(T, eski('yengil'), bor)).toEqual({ 'p:axo:yirik': false, 'p:page:a:hud': true, sun: true });
    expect(darajaTikla(T, eski('tia'), m => m.id !== 'p:axo:yirik')).toMatchObject({ 'p:axo:yirik': false, 'p:page:a:hud': true });
  });
  it('qoʻlda oʻzgartirilgan albomda foydalanuvchi tanlovi qoladi', () => {
    const q = darajaTikla(T, eski('yengil', { 'p:page:a:pul': false, 'p:plan:qavat': true }), bor); expect(q).toEqual({ 'p:axo:yirik': false, 'p:page:a:hud': true, sun: true });
  });
  it('daraja tanlanmagan yoki yangi albom — sukutlar qoladi', () => {
    expect(darajaTikla(T, {}, bor)).toEqual({}); expect(darajaTikla(T, { 'p:plan:relyef': { visible: false }, sun: { visible: false } }, bor)).toEqual({});
  });
  it('bir marta bajariladi: belgisi albom bilan saqlanadi', () => {
    expect(normDoc({ v: 2, auto: { mats: {} } }).auto.tv).toBe(0); expect(normDoc({ v: 2, auto: { ...blankAuto(), tv: TARKIB_V } }).auto.tv).toBe(TARKIB_V); expect(normDoc({ v: 2, auto: { tv: 'x' } }).auto.tv).toBe(0);
  });
});
