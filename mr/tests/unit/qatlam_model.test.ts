/* «Qatlamlarga ajratish»: loyihadan qatlamlar modeli (22.12). Bu yerda chizma emas, maʼlumot tekshiriladi: qaysi qatlam bor, raqami, joyi va
   oʻlchami. Oynaning oʻzi — tests/e2e/qatlamlarga_ajratish.spec.ts. Kutilgan raqamlar etalon fayllardan yoki qoʻlda hisoblangan. */
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import polygonClipping, { type Polygon } from 'polygon-clipping';
import { importJSON } from '../../src/storage/db';
import { setLang } from '../../src/i18n';
import { frame, polyArea, type XY } from '../../src/core/geo';
import { bLevels } from '../../src/core/levels';
import { pointIn } from '../../src/core/plan';
import { derive } from '../../src/core/derive';
import type { Building, Garage, Project } from '../../src/core/doc';
import type { Limit } from '../../src/core/limits';
import { qatlamBor } from '../../src/qatlamlar/bor';
import { qatlamModel, type Qatlam, type QId, type QModel } from '../../src/qatlamlar/model';

const DIR = new URL('../fixtures/etalon/', import.meta.url), HAMMASI = ['etalon-yt', 'etalon-mu', 'etalon-olmaota', 'sintetik-4bino'];
const och = (nom: string, o: Partial<Project> = {}): Project => ({ ...importJSON(fs.readFileSync(new URL(`${nom}.archemistry.json`, DIR), 'utf8'), () => 'sinov'), ...o });
const gfa = (nom: string) => Math.round(JSON.parse(fs.readFileSync(new URL(`${nom}.expected.json`, DIR), 'utf8')).gfa);
const tekis = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');
const son = (m: QModel) => m.qatlamlar.map(q => [q.nom, ...q.sonlar.map(tekis)]), idlar = (m: QModel | null) => m!.qatlamlar.map(q => q.id);
const qatlam = (m: QModel | null, id: QId): Qatlam => m!.qatlamlar.find(q => q.id === id)!;
const yuza = (q: Qatlam, rang: string) => q.yuza.filter(y => y.rang === rang).flatMap(y => y.p ?? []), maydon = (p: XY[][][]) => p.reduce((s, r) => s + polyArea(r), 0);
const quti = (p: XY[]) => [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))];
/** loyiha boshiga nisbatan metrda berilgan nuqtalar → hujjat koordinatasi */
const yer = (d: Project, r: XY[]) => r.map(p => frame(d.origin).toGeo(p));
const tort = (x: number, y: number, a: number, b: number): XY[] => [[x, y], [x + a, y], [x + a, y + b], [x, y + b]];
const bino = (d: Project, id: string, r: XY[], floors: number, o: Partial<Building> = {}): Building => ({ id, footprint: yer(d, r), floors, nonRes: 0, use: 'turar', ...o });

beforeAll(async () => { (globalThis as { document?: unknown }).document ??= { documentElement: {} }; await setLang('uz'); });

describe('Qatlamlar va raqamlari', () => {
  it('Yangi Toshkent: toʻrt qatlam, raqamlari Lab hisobidan', () => {
    expect(son(qatlamModel(och('etalon-yt'))!)).toEqual([
      ['Mavjud holat', 'Bogʻ 4,85 ga', 'Ekin maydoni 2,11 ga'], ['Koʻchalar', '3 ta koʻcha, 820 m', '157 daraxt'], ['Hovlilar', '13 ta maydoncha', '152 daraxt'], ['Binolar', '39 ta seksiya, 1 ta bogʻcha', '118 846 m²'],
    ]);
  });
  it('Boshqa loyihalar: maʼlumoti yoʻq qatlam chiqmaydi', () => {   // koʻcha daraxtlari soni Lab sahnasidagidek: 157, 98, 122 (yongʻin yoʻlagi oʻtadigan joydagisi olinmaydi)
    const m2 = (nom: string) => `${gfa(nom).toLocaleString('ru-RU')} m²`.replace(/\u00a0/g, ' ');
    expect(son(qatlamModel(och('etalon-mu'))!)).toEqual([['Koʻchalar', '2 ta koʻcha, 493 m', '98 daraxt'], ['Hovlilar', '5 ta maydoncha', '108 daraxt'], ['Binolar', '41 ta seksiya', m2('etalon-mu')]]);
    expect(son(qatlamModel(och('etalon-olmaota'))!)).toEqual([['Koʻchalar', '3 ta koʻcha, 700 m', '122 daraxt'], ['Hovlilar', '6 ta maydoncha', '16 daraxt'], ['Binolar', '48 ta seksiya', m2('etalon-olmaota')]]);
    expect(son(qatlamModel(och('sintetik-4bino'))!)).toEqual([['Mavjud holat', 'Avtoyuvish 221 m²'], ['Hovlilar', '2 ta maydoncha', '519 daraxt'], ['Binolar', '4 ta bino', m2('sintetik-4bino')]]);
  }, 30_000);
  it('Binolar maydoni koʻrsatkichlar oynasidagi son bilan bir xil: cheginish va antresol ham hisobda', () => {
    // hovlisiz, koʻchasiz va kichik ikki bino: derive() shu loyihada tez, tekshiriladigani esa faqat maydon
    const asos = och('etalon-olmaota', { streets: [] }), d: Project = { ...asos, settings: { ...asos.settings, groundH: 5.4, yards: false }, buildings: [bino(asos, 'a', tort(-40, 0, 24, 14), 6, { tiers: [{ from: 5, inset: 2 }] }), bino(asos, 'b', tort(0, 0, 24, 14), 5, { nonRes: 1 })] };
    const kutilgan = Math.round(derive(d).gfa); expect(kutilgan).toBe(Math.round(24 * 14 * 4 + 20 * 10 * 2 + 24 * 14 * 5.4));   // 0,4 qavat — antresol
    expect(son(qatlamModel(d)!).at(-1)).toEqual(['Binolar', '2 ta bino', `${kutilgan.toLocaleString('ru-RU').replace(/\u00a0/g, ' ')} m²`]);
  });
  it('Koʻcha ham, bino ham yoʻq: ajratadigan narsa yoʻq', () => {
    const d = och('etalon-yt', { buildings: [], streets: [] }); expect(qatlamBor(d)).toBe(false); expect(qatlamModel(d)).toBeNull();
    expect(qatlamBor(och('etalon-yt', { buildings: [] }))).toBe(true); expect(qatlamBor(och('etalon-yt', { streets: [] }))).toBe(true);
  });
  it('Hovlilar hali yoʻq boʻlsa, oʻrnida dahalar varagʻi turadi', () => {
    const m = qatlamModel(och('etalon-yt', { buildings: [] })); expect(idlar(m)).toEqual(['mavjud', 'kocha', 'daha']); expect(son(m!)[2]).toEqual(['Dahalar', '8 ta daha, 6,15 ga']);
    const d = och('etalon-yt'); expect(idlar(qatlamModel({ ...d, settings: { ...d.settings, yards: false } }))).toEqual(['mavjud', 'kocha', 'daha', 'bino']);
  });
  it('Ingliz tilida nom va raqamlar tarjima qilinadi, birlik son toʻgʻri', async () => {
    await setLang('en'); try {
      const d = och('etalon-yt'); expect(son(qatlamModel(d)!)).toEqual([['Existing conditions', 'Garden 4.85 ha', 'Farmland 2.11 ha'], ['Streets', '3 streets, 820 m', '157 trees'], ['Courtyards', '13 play areas', '152 trees'], ['Buildings', '39 sections, 1 kindergarten', '118,846 m²']]);
      expect(son(qatlamModel({ ...d, streets: d.streets.slice(0, 1), buildings: [] })!)[1][1]).toMatch(/^1 street, \d+ m$/);
    } finally { await setLang('uz'); }
  });
});

describe('Joyi va oʻlchami', () => {
  for (const nom of HAMMASI) it(`${nom}: uchastka oʻz oʻqlariga buriladi, boshi oʻrtada, oʻlchami oʻzgarmaydi`, () => {
    const d = och(nom), m = qatlamModel(d)!, [x0, y0, x1, y1] = quti(m.site[0]);
    expect([x0 + x1, y0 + y1].map(Math.abs).every(v => v < 0.01)).toBe(true); expect(x1 - x0).toBeGreaterThanOrEqual(y1 - y0);
    expect(polyArea(m.site)).toBeCloseTo(polyArea(d.site!.rings.map(r => r.map(frame(d.origin).toLocal))), 0);
    const b = qatlam(m, 'bino').bino; expect(b).toHaveLength(d.buildings.length); expect(b.reduce((s, x) => s + polyArea([x.r]), 0)).toBeCloseTo(d.buildings.reduce((s, x) => s + polyArea([x.footprint.map(frame(d.origin).toLocal)]), 0), 0);
  });
  for (const nom of HAMMASI) it(`${nom}: hamma narsa uchastkada, uzoqdagi obyekt chizmani kattalashtirmaydi`, () => {
    const m = qatlamModel(och(nom))!, [x0, y0, x1, y1] = quti(m.site[0]), uzoq = (x: number, y: number, e: number) => x < x0 - e || y < y0 - e || x > x1 + e || y > y1 + e;
    for (const q of m.qatlamlar) {
      const e = q.id === 'kocha' ? 40 : 0.01, p = [...q.yuza.flatMap(y => [...(y.p ?? []).flat(2), ...Array.from({ length: (y.uch?.length ?? 0) / 2 }, (_, i): XY => [y.uch![i * 2], y.uch![i * 2 + 1]])]), ...q.chiziq.flatMap(c => c.s.flatMap((s): XY[] => [[s[0], s[1]], [s[3], s[4]]]))];   // koʻcha uchi chegaradan biroz chiqadi, varaq kesadi
      expect(p.filter(a => uzoq(a[0], a[1], e)), q.id).toEqual([]); expect(p.length, q.id).toBeGreaterThan(q.id === 'bino' ? -1 : 0);
      expect([...q.daraxt, ...(q.mayda ?? [])].filter(t => !pointIn([t[0], t[1]], m.site)), `${q.id} daraxtlari`).toEqual([]);
    }
  });
  it('Uchastkasi chizilmagan loyihada varaq binolar va koʻchalar atrofidagi toʻrtburchak', () => {
    const d = och('etalon-olmaota', { site: null }), m = qatlamModel(d)!, [x0, y0, x1, y1] = quti(m.site[0]); expect(m.site[0]).toHaveLength(4);
    for (const b of qatlam(m, 'bino').bino) for (const p of b.r) expect(p[0] > x0 + 5 && p[0] < x1 - 5 && p[1] > y0 + 5 && p[1] < y1 - 5).toBe(true);
  });
});

describe('Binolar', () => {
  it('Balandlik va qavatlar Lab sathlaridan; faqat ijtimoiy bino ajralib turadi', () => {
    const d = och('etalon-yt'), b = qatlam(qatlamModel(d), 'bino').bino; expect(b.map(x => x.h)).toEqual(d.buildings.map(x => bLevels(d.settings, x).top)); expect(b.map(x => x.qavat.length + 1)).toEqual(d.buildings.map(x => x.floors));
    expect(b.map(x => x.tur === 2)).toEqual(d.buildings.map(x => x.use === 'mtm')); expect(b.map(x => x.tur === 1)).toEqual(d.buildings.map(x => x.use !== 'mtm' && x.nonRes > 0));
  });
  it('Tutash seksiyalar orasi — chok: boʻyi teng boʻlsa bor, past qoʻshnida yoʻq', () => {
    const asos = och('etalon-olmaota'), chok = (f: number) => { const d = { ...asos, buildings: [bino(asos, 'a', tort(0, 0, 20, 14), 9), bino(asos, 'b', tort(20, 0, 20, 14), f)] }; return qatlam(qatlamModel(d), 'bino').bino.map(b => b.chok.filter(Boolean).length); };
    expect(chok(9)).toEqual([1, 1]); expect(chok(5)).toEqual([0, 0]);
  });
  it('Cheginishli bino pogʻonalarga boʻlinadi, stilobat ustidagi seksiya stilobatdan boshlanadi', () => {
    const asos = och('etalon-olmaota'), B = (o: Partial<Building>, f = 6) => { const d = { ...asos, buildings: [bino(asos, 'a', tort(0, 0, 40, 30), f, o)] }; return qatlam(qatlamModel(d), 'bino').bino; }, f = asos.settings.floorHeight;
    const p = B({ tiers: [{ from: 5, inset: 4 }] }); expect(p.map(x => [x.z0, x.h])).toEqual([[0, 4 * f], [4 * f, 6 * f]]); expect(polyArea([p[1].r])).toBeCloseTo(32 * 22, 0);
    expect(B({ z0: 2 }).map(x => [x.z0, x.h, x.qavat.length])).toEqual([[2 * f, 8 * f, 5]]);
  });
});

describe('Mavjud holat va hovlilar', () => {
  it('Kanal koʻcha ostidan oʻtadi: ochiq suv koʻchada koʻrinmaydi, oʻrnida uzuq chiziq', () => {
    const m = qatlamModel(och('etalon-yt')), h = qatlam(m, 'hovli'), suv = yuza(h, 'suv'), kocha = yuza(qatlam(m, 'kocha'), 'yol'), P = (x: XY[][][]) => x as unknown as Polygon[];
    expect(maydon(suv)).toBeGreaterThan(500); expect(maydon(polygonClipping.intersection(P(suv), P(kocha)) as unknown as XY[][][])).toBeLessThan(1); expect(maydon(yuza(qatlam(m, 'mavjud'), 'suv'))).toBeGreaterThan(maydon(suv));
    const quvur = h.chiziq.filter(c => c.yoyilgan); expect(quvur).toHaveLength(1); expect(quvur[0].uzuq).toBeTruthy(); expect(quvur[0].s.length).toBeGreaterThan(3);
  });
  it('Usti yopiladigan kanal hovlida koʻrinmaydi, mavjud holatda koʻrinadi', () => {
    const d = och('etalon-yt'), m = qatlamModel({ ...d, limits: d.limits!.map((l): Limit => l.suv ? { ...l, suv: { ...l.suv, yopiq: true } } : l) });
    expect(yuza(qatlam(m, 'hovli'), 'suv')).toEqual([]); expect(maydon(yuza(qatlam(m, 'mavjud'), 'suv'))).toBeGreaterThan(500);
  });
  it('Bogʻda daraxt, ekin maydonida egat bor; ular kanal qirgʻogʻiga chiqmaydi', () => {
    const q = qatlam(qatlamModel(och('etalon-yt')), 'mavjud'), bog = yuza(q, 'bog'), qir = yuza(q, 'qirgoq'), egat = q.chiziq.filter(c => c.rang === 'egat').flatMap(c => c.s);
    expect(maydon(bog)).toBeCloseTo(48528, -1); expect(q.mayda!.length).toBeGreaterThan(500); expect(egat.length).toBeGreaterThan(20);
    for (const t of q.mayda!) { expect(bog.some(p => pointIn([t[0], t[1]], p))).toBe(true); expect(qir.some(p => pointIn([t[0], t[1]], p))).toBe(false); }
  });
  it('Mavjud binolar varaqda hajmi bilan; saqlanadigani loyiha binolari yonida ham turadi', () => {
    const d = och('etalon-mu', { keep: [2] }), m = qatlamModel(d, { mavjud: [{ id: 1, rings: [tort(-60, 0, 12, 10)], h: 6 }, { id: 2, rings: [tort(30, 40, 20, 12)], h: 9 }] });
    expect(idlar(m)[0]).toBe('mavjud'); expect(son(m!)[0]).toEqual(['Mavjud holat', '2 ta bino']); expect(qatlam(m, 'mavjud').bino.map(b => b.h)).toEqual([6, 9]);
    expect(qatlam(m, 'bino').bino.filter(b => b.mavjud).map(b => b.h)).toEqual([9]); expect(son(m!).at(-1)![1]).toBe('41 ta seksiya');
  });
  it('Reyestrdagi daraxtlar mavjud holatda; loyiha daraxti ular turgan joyga qoʻyilmaydi', () => {
    const d = och('etalon-olmaota'), fr = frame(d.origin), oldin = qatlam(qatlamModel(d), 'kocha').daraxt.length, joy = och('etalon-olmaota').streets[0].axis.map(fr.toLocal);
    const bosh = joy[0], ox = joy[joy.length - 1], L = Math.hypot(ox[0] - bosh[0], ox[1] - bosh[1]), nuqta = Array.from({ length: Math.floor(L / 4) }, (_, i): XY => [bosh[0] + (ox[0] - bosh[0]) * i * 4 / L, bosh[1] + (ox[1] - bosh[1]) * i * 4 / L]);
    const qator = [-9, -7, 7, 9].flatMap(k => nuqta.map((p): XY => [p[0] - (ox[1] - bosh[1]) / L * k, p[1] + (ox[0] - bosh[0]) / L * k])), m = qatlamModel({ ...d, treeInv: [...qator.map(p => ({ at: fr.toGeo(p) })), { at: fr.toGeo([5000, 0]), atrof: true as const }] });
    const ichida = qator.filter(p => pointIn(p, d.site!.rings.map(r => r.map(fr.toLocal)))).length; expect(son(m!)[0]).toEqual(['Mavjud holat', `${ichida} daraxt`]);
    const yangi = qatlam(m, 'kocha').daraxt; expect(yangi.length).not.toBe(oldin + ichida);
  });
  it('Ochiq avtoturargoh hovlilar varagʻida', () => {
    const d = och('etalon-olmaota'), g = { id: 'g', grp: 'x', kind: 'yer_usti', ring: yer(d, tort(-10, -8, 30, 16)), levels: 1, spaces: 20 } as Garage;
    expect(maydon(yuza(qatlam(qatlamModel({ ...d, garages: [g] }), 'hovli'), 'parkovka'))).toBeCloseTo(480, 0); expect(yuza(qatlam(qatlamModel(d), 'hovli'), 'parkovka')).toEqual([]);
  });
});
