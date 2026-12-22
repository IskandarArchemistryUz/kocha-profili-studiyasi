/**
 * 22.12.2026 — DBN 2-toʻplam, 7-qabul testining ikkinchi yarmi (egasi tasdiqladi: «Hammasi maʼqul»):
 * «Panagacha masofa 500 m, koʻp qavatli uylar uchun 300 m dan oshsa, ogohlantirish chiqadi».
 * КМУ № 138 (10.03.2017), п. 5: «з найвіддаленішого місця їх розташування з урахуванням радіуса пішохідної доступності …, який приймається не більше
 * ніж: 300 метрів - для багатоповерхової забудови, забудови підвищеної поверховості та висотної забудови …; 500 метрів - для середньоповерхової
 * та малоповерхової забудови». Masofa uyning eng uzoq burchagidan piyoda yoʻl boʻylab oʻlchanadi.
 */
import { describe, it, expect } from 'vitest';
import { blankProject, migrate, type Building, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { buildNet, type Net } from '../../src/core/services';
import { panalar, panaMemo, panaR, panaRule } from '../../src/core/panamasofa';
import { parseGeoJSON, planImport, type ULFeature, type UserLayerMeta } from '../../src/core/userlayers';
import { UA_LEVEL } from '../../src/norms/sets';
import { LANGS, setLang, tr } from '../../src/i18n';

const O: [number, number] = [30.25, 50.52], fr = frame(O), YOQ = buildNet([]);
/** toʻgʻri toʻrtburchak uy: gʻarbi-janubiy burchagi (x, y), 20 × 10 m */
const uy = (id: string, x: number, y: number, floors: number, o: Partial<Building> = {}): Building =>
  ({ id, footprint: ([[x, y], [x + 20, y], [x + 20, y + 10], [x, y + 10]] as XY[]).map(fr.toGeo), floors, nonRes: 0, use: 'turar', ...o });
const loyiha = (buildings: Building[], o: Partial<Project> = {}): Project => { const p = blankProject('t'); return { ...p, origin: O, settings: { ...p.settings, normSet: 'UA' }, buildings, ...o }; };
const qatlam = (o: Partial<UserLayerMeta> = {}): UserLayerMeta => ({ id: 'ul_p', name: 'panalar', kind: 'nuqta', file: 'panalar.geojson', added: '2026-12-22', count: 1, bbox: [30, 50, 31, 51], visible: true, opacity: 0.15,
  catField: null, cats: [], nameField: null, heightField: null, floorsField: null, colorBy: 'bir', color: 0, labels: false, radius: 500, pana: true, ...o });
const nuqta = (x: number, y: number, p: ULFeature['p'] = {}): ULFeature => ({ pts: [fr.toGeo([x, y])], p });
/** sharqqa ketgan toʻgʻri koʻcha, har 50 m da tugun: uyning eng uzoq burchagi (0, 0) da, pana — koʻchaning x nuqtasida */
const kocha = (L = 2000): Net => buildNet([Array.from({ length: L / 50 + 1 }, (_, i): XY => [i * 50, 0])]);

describe('Panagacha masofa (КМУ № 138, п. 5)', () => {
  it('chegara: 5 qavatgacha 500 m, 6 qavat va undan baland 300 m (ДБН Б.2.2-12, дод. В.1)', () => {
    expect([1, 3, 4, 5].map(panaR)).toEqual([500, 500, 500, 500]);
    expect([6, 9, 10, 16, 17, 25].map(panaR)).toEqual([300, 300, 300, 300, 300, 300]);
  });
  it('3 qavatli uy: 500 m — mos, 501 m — ogohlantirish; 6 qavatli uy: 300 m — mos, 301 m — ogohlantirish', () => {
    const q = (floors: number, d: number) => panaRule(loyiha([uy('a', 0, 0, floors)]), [[d, 0]], kocha());
    for (const [floors, R] of [[3, 500], [6, 300]] as const) {
      // uyning (0, 10) burchagi koʻchadan 10 m ichkarida: yoʻl = 10 + d
      const ok = q(floors, R - 10), bad = q(floors, R - 9);
      expect([ok.status, ok.value, ok.limit, ok.unit]).toEqual(['pass', R, `≤ ${R}`, 'm']); expect(ok.where).toBeUndefined();
      expect([bad.status, bad.value, bad.limit]).toEqual(['review', R + 1, `≤ ${R}`]); expect(bad.where?.bids).toEqual(['a']);
    }
  });
  it('piyoda yoʻl boʻylab: toʻgʻri chiziqda 354 m, burilib borganda 510 m — ogohlantirish', () => {
    const L = buildNet([[[0, 0], [250, 0], [250, 250]]]), r = panaRule(loyiha([uy('a', 0, 0, 2)]), [[250, 250]], L);
    expect(r.value).toBe(510); expect(r.status).toBe('review');
  });
  it('baland va past uylar birga: har biri oʻz chegarasi bilan, belgilangani faqat uzoqlari', () => {
    // panagacha: a 410 (3 qavat, mos), b 410 (9 qavat, uzoq), c 560 (5 qavat, uzoq), d 260 (12 qavat, mos)
    const r = panaRule(loyiha([uy('a', 600, 0, 3), uy('b', 600, 0, 9), uy('c', 450, 0, 5), uy('d', 750, 0, 12)]), [[1000, 0]], kocha());
    expect(r.where?.bids).toEqual(['b', 'c']); expect(r.limit).toBe('≤ 300 / 500'); expect(r.value).toBe(560);
    expect(r.note).toContain('4 ta uydan 2 tasi');
  });
  it('stilobat ustidagi seksiya oʻz qavatlari va stilobat bilan sanaladi; stilobat, noturar bino sanalmaydi', () => {
    const r = panaRule(loyiha([uy('a', 0, 0, 5, { z0: 1 }), uy('p', 0, 0, 1, { gen: { grp: 'g', kind: 'stilobat' } }), uy('o', 0, 0, 9, { use: 'savdo' })]), [[400, 0]], kocha());
    expect(r.limit).toBe('≤ 300'); expect(r.where?.bids).toEqual(['a']);
    expect(panaRule(loyiha([uy('o', 0, 0, 9, { use: 'savdo' })]), [[400, 0]], kocha()).status).toBe('na');
  });
  it('atrof yoʻllari yuklanmagan: toʻgʻri masofa × 1,3 va buni izohda aytadi', () => {
    const q = (d: number) => panaRule(loyiha([uy('a', 0, 0, 2)]), [[-d, 0]], YOQ);   // eng uzoq burchak — (20, 10)
    expect(q(360).value).toBe(Math.round(Math.hypot(380, 10) * 1.3)); expect(q(360).status).toBe('pass'); expect(q(370).status).toBe('review');
    expect(q(360).note).toContain('1,3'); expect(panaRule(loyiha([uy('a', 0, 0, 2)]), [[100, 0]], kocha()).note).not.toContain('1,3');
  });
  it('daryoning narigi tomonidagi pana: yoʻl ulanmagan — yaqin koʻrinsa ham «mos» deyilmaydi', () => {
    const net = buildNet([[[0, 0], [0, 400]], [[100, 0], [100, 400]]]), r = panaRule(loyiha([uy('a', -20, 0, 2)]), [[100, 200]], net);
    expect(r.status).toBe('review'); expect(r.value).toBeUndefined(); expect(r.where?.bids).toEqual(['a']); expect(r.note).toContain('piyoda yoʻl topilmadi');
  });
  it('roʻyxat boʻsh joy: pana uzoqda boʻlsa ham ogohlantirish; roʻyxatning oʻzi yoʻq boʻlsa — tekshirilmadi va qanday qoʻshish yozilgan', () => {
    expect(panaRule(loyiha([uy('a', 0, 0, 2)]), [], kocha()).status).toBe('review');
    const na = panaRule(loyiha([uy('a', 0, 0, 2)]), null, kocha()); expect(na.status).toBe('na'); expect(na.note).toContain('Qatlamlar');
  });
  it('panalar faqat «pana» belgisi bor nuqtali qatlamdan, yoqilgan toifalardan va 5 km ichidan olinadi; qatlam yashirilgani hisobga taʼsir qilmaydi', () => {
    const cats = [{ v: 'ochiq', label: 'ochiq', color: 0, on: true, n: 1 }, { v: 'maktab', label: 'maktab', color: 0, on: false, n: 1 }];
    const data = new Map([['ul_p', [nuqta(100, 0, { t: 'ochiq' }), nuqta(200, 0, { t: 'maktab' }), nuqta(5200, 0, { t: 'ochiq' })]], ['ul_b', [nuqta(50, 0)]]]);
    const ol = (...userLayers: UserLayerMeta[]) => panalar(loyiha([], { userLayers }), data)?.map(p => p.map(Math.round));
    const p = qatlam({ catField: 't', cats }), bekat = qatlam({ id: 'ul_b', pana: undefined });
    expect(ol(p, bekat)).toEqual([[100, 0]]); expect(ol({ ...p, visible: false })).toEqual([[100, 0]]);
    expect(ol(bekat)).toBeUndefined(); expect(ol()).toBeUndefined();
    expect(ol(qatlam({ id: 'ul_kelmagan' }))).toBeUndefined();   // obyektlari hali yuklanmagan
  });
  it('fayl ochilganda pana roʻyxati taniladi, bekat va maktab roʻyxati — yoʻq; belgi loyihada saqlanadi', () => {
    const f = (props: Record<string, unknown>) => parseGeoJSON(JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: O } }] }));
    const och = (file: string, props: Record<string, unknown> = {}) => planImport(file, f(props), 'wgs84').meta.pana;
    expect([och('kiyev_shahri_panalar.geojson'), och('a.geojson', { nomi: 'Oddiy pana (найпростіше укриття)' }), och('b.geojson', { Тип: 'Протирадіаційне укриття' }), och('v.geojson', { type: 'Захисна споруда' }), och('Fond_shelters.json'), och('g.json', { nomi: 'Germetik pana (сховище)' })]).toEqual([true, true, true, true, true, true]);
    expect([och('kiyev_shahri_bekatlar.geojson', { nomi: 'Зупинка' }), och('maktablar.geojson', { nomi: 'Школа № 1' }), och('panama.geojson', { nomi: 'Прибережна захисна смуга' }), och('suv.geojson', { nomi: 'Київське водосховище' })]).toEqual([undefined, undefined, undefined, undefined]);
    const back = (x: unknown) => migrate({ ...blankProject('t'), userLayers: [x] }).userLayers![0];
    expect(back(qatlam()).pana).toBe(true); expect('pana' in back(qatlam({ pana: 'x' as never }))).toBe(false); expect('pana' in back(qatlam({ kind: 'chiziq' }))).toBe(false);
  });
  it('muharrir uchun: loyiha oʻzgarmasa hisob qaytarilmaydi; uy surilsa, koʻcha chizilsa, toifa oʻchirilsa yoki roʻyxat kelsa — yangilanadi', () => {
    const cats = [{ v: 'ochiq', label: 'ochiq', color: 0, on: true, n: 1 }], L = qatlam({ catField: 't', cats }), roads = [{ cls: 'residential', pts: [[0, 0], [300, 0]].map(p => fr.toGeo(p as XY)) }];
    const f = panaMemo(), d = loyiha([uy('a', 0, 0, 3)], { userLayers: [L] }), data = new Map<string, ULFeature[]>();
    expect(f(d, data, roads).status).toBe('na'); data.set('ul_p', [nuqta(300, 400, { t: 'ochiq' })]);
    const r = f(d, data, roads); expect([r.status, r.value]).toEqual(['review', Math.round(Math.hypot(300, 400) * 1.3)]);   // pana yoʻldan 300 m dan uzoq — toʻgʻri chiziq
    expect(f({ ...d, name: 'boshqa' }, data, roads)).toBe(r);
    const st = { ...d, streets: [{ id: 's', axis: ([[300, 0], [300, 400]] as XY[]).map(fr.toGeo), profile: 'x' }] }; expect(f(st, data, roads).value).toBe(710);
    expect(f({ ...st, buildings: [uy('a', 250, 0, 3)] }, data, roads).value).toBe(460);
    expect(f({ ...st, userLayers: [{ ...L, cats: [{ ...cats[0], on: false }] }] }, data, roads).value).toBeUndefined();
  });
  it('izohlar hamma tilda, oʻzbekcha qoldiqsiz; darajasi — majburiy', async () => {
    (globalThis as any).document ??= { documentElement: {} };
    expect(UA_LEVEL[panaRule(loyiha([]), null, YOQ).id]).toBe('majburiy');
    const N = kocha(), P: XY[] = [[1000, 0]], bir = [uy('a', 0, 0, 2)], natija = [panaRule(loyiha([uy('a', 600, 0, 3)]), P, N), panaRule(loyiha([uy('a', 300, 0, 3), uy('b', 700, 0, 9)]), P, N), panaRule(loyiha(bir), P, N), panaRule(loyiha(bir), [[100, 0]], YOQ), panaRule(loyiha(bir), [], N), panaRule(loyiha(bir), null, N), panaRule(loyiha([]), P, N)];
    for (const l of LANGS.map(x => x.id).filter(x => x !== 'uz')) {
      await setLang(l);
      for (const r of natija) for (const s of [r.title, r.note!]) expect(tr(s), `${l}: ${s}`).not.toMatch(/ʻ|ʼ|\b(uy|uydan|pana|panadan|masofa|yoʻl|qavat|tasi|hammasi|roʻyxat)\b/i);
    }
    await setLang('uz');
  });
});
