/**
 * 21.12.2026 (egasi: «DBN tanlansa ShNQ dan hech narsa ishlamasin») — reyestr 37–61: har bir son uchun
 *  1) sizish sinovi: Oʻzbekiston doimiysi ataylab buziladi → UA natijasi oʻzgarmaydi, UZ natijasi oʻzgaradi (usul ishlashining nazorati);
 *  2) UA qiymati DBN bandidagi songa teng; DBN da son yoʻq boʻlsa — «DBN boʻyicha tekshirilmaydi».
 * Loyiha sunʼiy: 240 × 160 m, 10 va 5 qavatli seksiya, bogʻcha va maktab parseli, berk koʻcha.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import editorSrc from '../../src/ui/editor.ts?raw';
import kompasSrc from '../../src/ui/torkompas.ts?raw';

type NS = 'UA' | 'UZ';
type Mods = Awaited<ReturnType<typeof load>>;
/** mock — modul boʻyicha buzilgan eksportlar; mut — obyekt doimiylarini joyida buzish */
async function load(mock: Record<string, Record<string, unknown>> = {}) {
  vi.resetModules();
  for (const [m, x] of Object.entries(mock)) vi.doMock(`../../src/core/${m}`, async orig => ({ ...(await orig() as object), ...x }));
  // soxta modullar parallel importdan oldin birma-bir yuklanadi — aks holda asl nusxa ulanib qoladi
  for (const m of Object.keys(mock)) await import(`../../src/core/${m}.ts`);
  const [doc, geo, L, D, T, S, PN, U, ML, LR, PR, K, TT, Q, FF, A, G, SE, FA, SO, UA] = await Promise.all([
    import('../../src/core/doc'), import('../../src/core/geo'), import('../../src/core/landscape'), import('../../src/core/derive'), import('../../src/core/tep'), import('../../src/core/sheet'),
    import('../../src/core/plannorm'), import('../../src/core/uanum'), import('../../src/core/mlpark'), import('../../src/core/lowrise'), import('../../src/core/profiles'), import('../../src/core/kompas'),
    import('../../src/core/tomtosiq'), import('../../src/core/quyosh'), import('../../src/core/fasadfire'), import('../../src/core/aholi'), import('../../src/core/genfix'), import('../../src/core/streetends'),
    import('../../src/core/fireaccess'), import('../../src/core/social'), import('../../src/norms/ua')]);
  return { doc, geo, L, D, T, S, PN, U, ML, LR, PR, K, TT, Q, FF, A, G, SE, FA, SO, UA };
}
afterEach(() => { for (const m of ['landscape', 'mtmrule', 'mlpark', 'fireaccess', 'derive']) vi.doUnmock(`../../src/core/${m}`); });

function project(M: Mods, set: NS, st: Record<string, unknown> = {}) {
  const O: [number, number] = [30.52, 50.45], fr = M.geo.frame(O), rect = (x: number, y: number, w: number, d: number) => ([[x, y], [x + w, y], [x + w, y + d], [x, y + d]] as [number, number][]).map(fr.toGeo), p = M.doc.newMrProject('t');
  const doc = M.doc.migrate({ ...p, origin: O, settings: { ...p.settings, normSet: set, yards: true, ...st }, site: { rings: [rect(-120, -80, 240, 160)] },
    streets: [{ id: 's1', axis: [[-120, 0], [120, 0]].map(q => fr.toGeo(q as [number, number])), profile: 'mahalliy-20' }],
    zones: [{ id: 'z1', at: fr.toGeo([0, -45]), use: 'turar' }, { id: 'z2', at: fr.toGeo([0, 45]), use: 'mtm' }],
    buildings: [{ id: 'a', footprint: rect(-80, -60, 48, 15), floors: 10, nonRes: 0, use: 'turar' }, { id: 'b', footprint: rect(10, -60, 48, 15), floors: 5, nonRes: 0, use: 'turar' }, { id: 'm', footprint: rect(-20, 40, 40, 14), floors: 2, nonRes: 0, use: 'mtm' }] } as never);
  return { doc, fr };
}
const rnd = (v: unknown) => JSON.stringify(v, (_k, x) => typeof x === 'number' ? Math.round(x * 100) / 100 : x);
/** Loyihadan chiqadigan hamma narsa: hisob, TEP, yashil balans jadvali, yongʻin yoʻllari, DBN qoidalari */
function all(M: Mods, set: NS, st: Record<string, unknown> = {}) {
  const { doc } = project(M, set, st), d = M.D.derive(doc);
  return { d, doc, tep: M.T.tepRows(d, doc), green: M.S.greenRows(doc), land: M.L.landscape(doc), rules: M.UA.uaResults(d, doc) };
}
const print = (r: ReturnType<typeof all>) => rnd({ tep: r.tep, green: r.green, need: r.d.playNeed, pop: r.d.population, mtm: r.d.mtmCap, prov: r.d.parkingProv, land: r.land.map(y => [y.play.map(p => [p.kind, p.area]), y.trees.length, y.fire?.w]), rules: r.rules.map(x => [x.id, x.status, x.value, x.limit]) });

describe('sizish: UZ doimiysi buzilsa UA oʻzgarmaydi, UZ oʻzgaradi', () => {
  const CASES: [string, Record<string, Record<string, unknown>>, Record<string, unknown>][] = [
    ['38: yashil balans jadvali 86-band (30 %)', { landscape: { GREEN_86: 77 } }, {}],
    ['43: aholi m²/kishi', {}, { m2PerPerson: 9 }],
    ['44: bogʻcha binosi 33 m²/oʻrin', { mtmrule: { MTM_M2: 99 } }, {}],
  ];
  for (const [n, mock, st] of CASES) it(n, async () => {
    const a = await load(), u0 = print(all(a, 'UA')), z0 = print(all(a, 'UZ')); vi.resetModules();
    const b = await load(mock);
    expect(print(all(b, 'UA', st))).toBe(u0); expect(print(all(b, 'UZ', st))).not.toBe(z0);
  }, 60000);

  it('47, 52, 56, 58: jadvallar joyida buziladi', async () => {
    const M = await load(), at = (s: NS) => M.PN.withPN(s, () => rnd({
      lot: [1, 2, 3, 4, 5].map(M.ML.need413), low: (['yakka', 'taunhaus', 'juft'] as const).map(k => M.LR.lowP(k).minPlot),
      prof: M.PR.PROFILES.map(p => M.PR.checkProfile(p).map(i => [i.what, i.norm])) }));
    const pv = (s: NS) => all(M, s).d.pv.mwh;
    const u = at('UA'), z = at('UZ'), pu = pv('UA');
    for (const k of [2, 3, 4, 5]) M.ML.ML_413[k] = 99; for (const k of ['yakka', 'taunhaus', 'juft'] as const) M.LR.LOW[k].minPlot = 999;
    for (const c of Object.values(M.PR.CATS)) { if (c.red) c.red = [1, 2]; if (c.lane) c.lane = [9, 10]; if (c.walk) c.walk = 9; if (c.lanes) c.lanes = [7, 8]; }
    Object.assign(M.Q.PV2, { E: 9999 });
    expect(at('UA')).toBe(u); expect(at('UZ')).not.toBe(z); expect(pv('UA')).toBe(pu); expect(pu).toBe(0);
  }, 60000);
});

describe('UA qiymati — DBN bandi boʻyicha', () => {
  it('38, 43, 45, 46, 49, 53, 58: hisob, TEP va yashil balans', async () => {
    const M = await load(), r = all(M, 'UA'), z = all(M, 'UZ'), row = (x: typeof r, n: string) => x.tep.find(t => t.name.startsWith(n));
    expect(r.d.population).toBeCloseTo(r.d.apartments * 2.5, 6);                       // п. 6.1.5, 6.1.15
    expect(r.green.some(g => /25 %.*табл\. 8\.2/.test(g.t))).toBe(true); expect(rnd(r.green)).not.toMatch(/30 %\)|86-band|87-band/);
    expect(row(r, 'UMN')?.note).toContain(M.U.NOT_DBN); expect(row(r, 'UMN')?.note).not.toMatch(/4,5/); expect(row(z, 'UMN')?.note).toMatch(/4,5/);
    for (const n of ['Maktab oʻrinlari', 'MTM oʻrinlari']) { expect(row(r, n)?.note).toContain(M.U.NOT_DBN); expect(row(r, n)?.note).not.toMatch(/talab/); expect(row(z, n)?.note).toMatch(/talab ≥/); }
    // п. 6.1.5: maydoncha va yoʻlaklar — koʻkalamzorning koʻpi bilan 30 %
    expect(M.U.uaPlayCap(700, 1000)).toBeCloseTo(300); expect(M.U.uaPlayCap(700, 100)).toBe(100);
    expect(M.U.UA_LOT_M2).toBe(25);                                                     // В.2.3-15, п. 4.6
  }, 60000);

  it('39, 40: yongʻin yoʻli 3,5 m; 5–7 / 9–11 m; 9 qavatdan — hamma tomondan (п. 15.3.1)', async () => {
    const M = await load(), u = project(M, 'UA').doc, z = project(M, 'UZ').doc, w = all(M, 'UA').land.map(y => y.fire?.w).filter(v => v != null);
    expect([M.U.uaFireBand(26.5), M.U.uaFireBand(27)]).toEqual([[5, 7], [9, 11]]);
    expect(w.length).toBeGreaterThan(0); expect(Math.min(...w as number[])).toBeGreaterThanOrEqual(3.5);
    expect(u.buildings.map(b => M.FA.fireHigh(u, b))).toEqual([true, false, false]);
    const nine = { ...u.buildings[0], floors: 9 }; z.settings.floorHeight = u.settings.floorHeight = 3; expect([M.FA.fireHigh(u, nine), M.FA.fireHigh(z, nine)]).toEqual([true, false]);   // 9 qavat < 28 m: ShNQ boʻyicha «past»
  }, 60000);

  it('41, 42, 44: ijtimoiy ehtiyoj hisoblanmaydi — Toshkent yosh tarkibi berilsa ham', async () => {
    const M = await load(), { DEMO } = await import('../../src/core/demography'), d = { population: 1000, schoolCap: 0, mtmCap: 0 };
    const demo = DEMO.rows.find(x => x.code === '1726')!;
    const u = M.A.needs(d, demo, true), z = M.A.needs(d, demo);
    expect(u.every(r => r.na === true && r.need === 0)).toBe(true); expect(z.some(r => r.need > 0)).toBe(true);
    expect(M.A.needTable(u).slice(1).every(r => r.some(c => c.includes(M.U.NOT_DBN)))).toBe(true);
  }, 60000);

  it('48, 55: daraxt devordan ≥ 5 m (В.2.3-5, табл. 11.1); grunt qalinligi daraxtni kamaytirmaydi', async () => {
    const M = await load(), { fr } = project(M, 'UA'), n = (s: NS, soil: number) => all(M, s, { soil }).land.reduce((t, y) => t + y.trees.length, 0);
    const r = all(M, 'UA'), B = r.doc.buildings.map(b => b.footprint.map(fr.toLocal)), T = r.land.flatMap(y => y.trees);
    const dist = (p: [number, number], q: [number, number][]) => { const xs = q.map(v => v[0]), ys = q.map(v => v[1]); return Math.hypot(Math.max(Math.min(...xs) - p[0], 0, p[0] - Math.max(...xs)), Math.max(Math.min(...ys) - p[1], 0, p[1] - Math.max(...ys))); };
    expect(T.length).toBeGreaterThan(0); expect(Math.min(...T.flatMap(t => B.map(b => dist(t as [number, number], b as [number, number][]))))).toBeGreaterThanOrEqual(4.95);
    expect(n('UA', 0.25)).toBe(n('UA', 1.5));
  }, 60000);

  it('51: torets koʻr devori — dbnSep, 0,3·(H1+H2) emas', async () => {
    const M = await load(), sec = (x: number) => ({ ring: [[x, 0], [x + 30, 0], [x + 30, 15], [x, 15]] as [number, number][], floors: 9, kind: 'seksiya', nonRes: 0 }), S = () => [sec(0), sec(46)] as never[];
    const run = (s: NS) => { const x = S(); M.PN.withPN(s, () => M.G.assignEnds(x, [], 15, 3)); return x.map((q: { blind?: number[] }) => q.blind?.length ?? 0); };
    expect(run('UZ')).toEqual([1, 1]); expect(run('UA')).toEqual([0, 0]);   // oraliq 16 m: UZ 0,3·54 = 16,2 m; DBN — 15 m
  }, 60000);

  it('52, 56: garaj m²/joy, nogironlar 10 %, uchastka 500 / 150 m²', async () => {
    const M = await load();
    M.PN.withPN('UA', () => { expect([1, 2, 3, 4, 5, 6, 7].map(M.ML.need413)).toEqual([30, 20, 14, 12, 10, 8, 6]); expect(M.ML.pct5(100)).toBe(10); expect(M.LR.lowP('yakka').minPlot).toBe(500); expect(M.LR.lowP('taunhaus').minPlot).toBe(150); expect(M.LR.lowP('yakka').side).toBe(3); expect(M.ML.lotM2(true)).toBe(25); });
    M.PN.withPN('UZ', () => { expect(M.ML.pct5(100)).toBe(5); expect(M.LR.lowP('yakka').minPlot).not.toBe(500); expect(M.ML.lotM2(true)).toBe(35); });
  }, 60000);

  it('54: kompas 2,5 soat (ДСП 173-96, п. 4.6)', async () => {
    const M = await load(), c = (need?: number) => M.K.insolCompass(50.45, 30.52, { H: 27, ...(need ? { need } : {}) }), a = c(M.U.UA_SUN_H), b = c();
    expect(M.U.UA_SUN_H).toBe(2.5);
    for (const r of a.rows) expect(r.ok).toBe(r.facades.filter(f => f.run >= 2.5).length); for (const r of b.rows) expect(r.ok).toBe(r.facades.filter(f => f.run >= 2).length);
  }, 60000);

  it('57: burilish joyi R ≥ 10 m oʻq boʻyicha yoki 12 × 12 m, berk koʻcha ≤ 150 m (п. 6.1.20, 15.3.6)', async () => {
    const M = await load(), u = M.SE.turnSize(project(M, 'UA').doc), z = M.SE.turnSize(project(M, 'UZ').doc);
    expect(u.sq).toBe(12); expect(u.r).toBeGreaterThanOrEqual(10); expect(u.r).toBeLessThan(15); expect(z).toEqual({ r: 15, sq: 20 }); expect(M.U.UA_DEAD.len).toBe(150);
  }, 60000);

  it('58, 59: quyosh ehtiyoji va fasad sinfi tekshirilmaydi; tom toʻsigʻi — balandligi DBN da yoʻq; yorugʻlik 1:8', async () => {
    const M = await load(), u = project(M, 'UA').doc, z = project(M, 'UZ').doc;
    expect(M.Q.pvNeed(u)).toEqual([]); expect(M.FF.facadeFire(u)).toEqual([]);
    expect(M.TT.roofFence(u).every(r => r.need === 0 && r.status !== 'fail')).toBe(true); expect(M.TT.roofFence(z).some(r => r.need > 0)).toBe(true);
    expect(M.U.UA_DAYLIGHT).toBe(8);
  }, 60000);

  it('61: Bogʻshunos — 25 / 60–80 %, 2,9 m²/kishi, xoʻjalik yoʻq; son yoʻq joyda null', async () => {
    const { parkNorm } = await import('../../src/bogshunos/parknorm'), { H4 } = await import('../../src/bogshunos/dastur'), s = { kind: 'turarjoy' as const, rekonstruksiya: true };
    const at = () => rnd([parkNorm({ ...s, ua: true }, true), parkNorm({ ...s, ua: true }, false), parkNorm({ kind: 'ormon', rekonstruksiya: true, ua: true }, false)]), z = () => rnd(parkNorm(s, true)), a = at(), b = z();
    const n = parkNorm({ ...s, ua: true }, true); expect([n.green, n.play.xojalik, n.q]).toEqual([25, null, null]); expect(n.playSum).toBeCloseTo(2.9); expect(parkNorm({ ...s, ua: true }, false).minHa).toBe(1.5);
    expect(a).not.toMatch(/ShNQ|-band|-jadval/); expect(parkNorm(s, true).green).toBe(30);
    const sp = H4.sport; Object.assign(H4, { sport: 9 }); try { expect(at()).toBe(a); expect(z()).not.toBe(b); } finally { Object.assign(H4, { sport: sp }); }
  }, 60000);
});

describe('37, 42, 47, 50, 54, 56, 57, 59, 60: muharrir panellari UZ doimiysini UA shoxisiz ishlatmaydi', () => {
  const src = [editorSrc, kompasSrc].join('\n').split('\n');   // 22.12: insolyatsiya kompasi — alohida modul (ui/torkompas.ts)
  const RULES: [string, RegExp][] = [
    ['37 GREEN_86', /GREEN_86(?!.*from ')/], ['42 demoRow(distLive)', /demoRow\(this\.distLive\(\)\)/], ['50 90-band tugmalari', /id: 'play90' /], ['54 gʻarb yoyi', /class="tk-g"/],
    ['56 LOW jadvali', /\bLOW\[[^\]]+\](?!\.floors)/], ['57 berk koʻcha 150', /n\.len > /], ['57 burilish joyi R 15 m', /'R 15 m'/], ['58 quyosh E', /PV2\.E\)/], ['59 yorugʻlik 1:10', /1:10 gacha/], ['60 H × 0,25', /\.top \* 0\.25/]];
  for (const [n, re] of RULES) it(n, () => {
    const hit = src.filter(l => re.test(l)); if (!n.startsWith('56')) expect(hit.length).toBeGreaterThan(0);
    // istisno: `const dr = demoRow(…)` — natijasi ishlatilmaydi (void dr)
    for (const l of hit) expect(/\bua\b|!ua|uaK|=== 'UA'|void dr|const dr = /.test(l) ? '' : l.trim().slice(0, 160)).toBe('');
  });
  it('47, 52, 56: panel loyiha toʻplamida chiziladi', () => { expect(src.join('\n')).toContain('private renderPanel(): void { withPN(this.normSet(), () => this.renderPanel0()); }'); });
});
