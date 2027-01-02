import { retainedTrees } from '../../src/bogshunos/geojson';
import { handle, type WOut } from '../../src/bogshunos/worker';
import { garageRings, inventoryBalance } from '../../src/bogshunos/garaj';
import { expect, it } from 'vitest';
import { etalon, hovliMalumot, OPT } from './bog_lib';
import { parkNorm } from '../../src/bogshunos/parknorm';
import { qc } from '../../src/bogshunos/nazorat';
import { design, VARS, type DesignOut } from '../../src/bogshunos/design';
import { targets } from '../../src/bogshunos/od';
import { plant } from '../../src/bogshunos/planting';
import { quantities } from '../../src/bogshunos/cost';
import { buildAlbom, type AlbomSrc } from '../../src/bogshunos/albom';
import { dxfModel } from '../../src/bogshunos/dxfmodel';
import { context, analyze } from '../../src/bogshunos/analyze';
import { frame } from '../../src/core/geo';
import { mergeMr, mrCtx } from '../../src/bogshunos/frommr';
import type { XY } from '../../src/bogshunos/types';

it('Kontur boshi, yopilishi va yoʻnalishi oʻzgarsa ham bir marta chiziladi', () => {
  const a: XY[] = [[0,0],[5,0],[5,5],[0,5]];
  const b: XY[] = [[0,0],[5,0],[5,6],[0,5]];
  const rings = [a, [...a].reverse(), [a[2],a[3],a[0],a[1],a[2]], b];
  expect(garageRings({ osm: rings.map(r => ({ k:'mr', v:'yer_osti', kind:'pg', g:[[r]] })) })).toEqual([a,b]);
});

it('Yerosti avtoturargohi mavjud daraxtlarni alohida hisoblaydi va kontur olib tashlansa qaytaradi', async () => {
  const doc = etalon('etalon-yt'), id = 'hovli:1';
  doc.garages = [];
  const { site, data } = await hovliMalumot(doc, id), F = frame(site.origin);
  const ring: XY[] = [[-5,-5],[5,-5],[5,5],[-5,5]];
  const points: XY[] = [[0,0],[5,0],[5.02,-3],[-3,2]];
  // Sinov nuqtalari tayyor sport va bolalar maydonchalaridan tashqarida.
  for (const p of [...ring, ...points]) p[0] += 24;
  data.trees = points.map((p, i) => ({ p, sp: ['Yuksak aylant','Sharq chinori','Tut','—'][i], d: i === 3 ? 0 : 30, c: 4, h: 5, ok: true }));
  const refresh = async () => {
    mergeMr(data, (await mrCtx(doc, id))!, F);
    return context(site, data);
  };
  const base = await refresh();
  expect(base.trees.map(t => t.p)).toEqual(points);
  const garage = { id: 'g', grp: 'test', kind: 'yer_osti' as const, levels: 1, spaces: 3, ring: ring.map(F.toGeo) };
  doc.garages = [garage, { ...garage, id: 'g2' }];
  const C = await refresh();
  expect(C.trees.map(t => t.p)).toEqual([points[2]]);
  expect(C.garageTrees?.map(t => t.p)).toEqual([points[0], points[1], points[3]]);
  expect(data.trees).toHaveLength(4);
  for (const p of [points[1], points[3]]) {
    const k = C.G.idx(p[0], p[1]);
    expect([C.keep?.[k], C.rpa[k]]).toEqual([1, 1]);
  }
  const calculate = (ctx: typeof C) => {
    const { A, cls } = analyze(site, data, ctx, OPT), T = targets(ctx, data);
    const DO = Object.fromEntries(VARS.map(v => [v.id, design(ctx, A, T.attr, T.inner, v, { kind: site.kind, hovli: true })])) as Record<'A' | 'B' | 'C', DesignOut>;
    return { A, cls, DO };
  };
  const { A, cls, DO } = calculate(C);
  for (const p of [points[1], points[3]]) expect(cls[C.G.idx(...p)]).toBe(2);
  const variant = DO.A.V;
  const conflict = { ...DO.A, V: { ...variant, paths: [{ ...variant.paths[0], w: 2, g: [points[1], points[3]] }] } };
  expect(qc(C, A, conflict, { hovli: true })).toContainEqual(expect.objectContaining({ k: 'Yoʻlak daraxt ildizi hududiga tushgan', s: 'xato', v: '2' }));
  const src: AlbomSrc = { site, data, C, A, cls, D: DO, chosen: 'A', date: '26.12.2026' };
  expect.soft(A.trees.n).toBe(4);
  expect.soft(A.trees.species).toBe(4);
  expect.soft(A.trees.canopy).toBe(analyze(site, data, base, OPT).A.trees.canopy);
  const sheet = buildAlbom(src).find(s => s.id === 'saqlash')!;
  expect(sheet.svg).toMatch(/>Jami<\/text><text[^>]*>4<\/text>/);
  expect(sheet.svg).toMatch(/>Kompensatsiya koʻchatlari \(VMQ-86\)<\/text><text[^>]*>10<\/text>/); expect(sheet.svg).toContain('Ruxsatnoma toʻlovi, mln soʻm (VMQ-86)');
  const model = dxfModel(src, true);
  for (const p of points) expect.soft(model.shakl.some(s => s.t === 'ay' && s.r === 0.12 && s.c[0] === p[0] && s.c[1] === p[1])).toBe(true);
  const outline = model.qatlam.findIndex(q => q.n === 'Yer osti avtoturargohi' && q.lt === 'uzuq');
  expect.soft(model.shakl.some(s => s.q === outline && s.t === 'pl' && s.yopiq)).toBe(true);
  expect.soft(sheet.svg).toContain('stroke="#245fa6" stroke-width="0.7" stroke-dasharray="1.4 .8"');
  expect(sheet.svg.match(/<path [^>]*stroke="#245fa6"[^>]*stroke-dasharray="2 1"/g)).toHaveLength(1);
  expect(model.shakl.filter(s => s.q === outline && s.t === 'pl' && s.yopiq)).toHaveLength(1);
  const trunkLayer = (p: XY) => model.shakl.find(s => s.t === 'ay' && s.r === 0.12 && s.c[0] === p[0] && s.c[1] === p[1])!.q;
  expect.soft(new Set([points[0], points[1], points[3]].map(trunkLayer)).size).toBe(3);
  const remote = ring.map(([x,y]) => F.toGeo([x + 2000, y]));
  const old = doc.garages;
  doc.garages = [...old, { ...garage, id: 'remote', ring: remote }];
  expect.soft(mergeMr(data, (await mrCtx(doc, id))!, F)).toBe(false);
  doc.garages = old;
  for (const variant of Object.values(DO)) {
    const PL = plant(C, A, variant, cls);
    const balance = inventoryBalance(C, PL);
    expect(Object.values(balance.counts).reduce((sum, n) => sum + n, 0)).toBe(A.trees.n);
    expect(balance.counts.protect).toBe(1);
    expect(balance.counts.review).toBe(1);
    const q = quantities({ C, DO: variant, PL, N: null, hovli: true });
    expect.soft(q.find(x => x.k === 'kesish')?.q).toBe(1);
    const rows = qc(C, A, variant, { hovli: true }).filter(r => r.n === 'Yer osti avtoturargohi');
    expect(rows.map(r => [r.k, r.v, r.s])).toEqual([
      ['Mavjud — kesiladi', '1', 'ogoh'],
      ['Saqlanishi shart obyektlar', '1', 'xato'],
      ['tekshirilsin', '1', 'ogoh'],
    ]);
  }
  // Lotincha nomlar reyestrga mos kelmasa, taxminiy kesish qarorini chiqarmaymiz.
  data.trees[0].sp = 'Ailanthus altissima';
  data.trees[1].sp = 'Pinus eldarica';
  const unverified = qc(await refresh(), A, DO.A, { hovli: true });
  expect(unverified.filter(r => r.n === 'Yer osti avtoturargohi').map(r => [r.k, r.v])).toEqual([['tekshirilsin', '3']]);
  data.trees[0].sp = 'Yuksak aylant';
  data.trees[1].sp = 'Sharq chinori';
  // Hamma daraxt yerosti inshootiga tushsa ham inventar varagʻi qoladi.
  data.trees[2] = { ...data.trees[2], sp: 'Yuksak aylant', d: 15 };
  doc.garages = [{ ...garage, ring: ring.map(([x, y]) => F.toGeo([x + (x > 24 ? 1 : 0), y])) }];
  const all = await refresh(), full = calculate(all);
  expect(all.trees).toHaveLength(0);
  expect(full.A.trees.n).toBe(4);
  const only = { ...src, C: all, A: full.A, D: full.DO, cls: full.cls };
  const inventory = buildAlbom(only).find(s => s.id === 'saqlash');
  expect(inventory?.svg).toMatch(/>Jami<\/text><text[^>]*>4<\/text>/);
  const planting = plant(all, full.A, full.DO.A, full.cls);
  const before = { ...planting.counts };
  expect(inventoryBalance(all, planting).counts).toEqual({
    saqlanadi: 0, yol_suriladi: 0, kochiriladi: 1, kesiladi: 1, protect: 1, review: 1,
  });
  expect(planting.counts).toEqual(before);
  const total = quantities({ C: all, DO: full.DO.A, PL: planting, N: null, hovli: true });
  expect(total.find(x => x.k === 'kochirish')?.q).toBe(1);
  expect(total.find(x => x.k === 'kesish')?.q).toBe(1);
  // Panel va xarita uchun brauzer oladigan haqiqiy xabarlarni tekshiramiz.
  const messages: WOut[] = [], collect = (m: WOut) => { messages.push(m); };
  handle({ t: 'analyze', site, data, opt: OPT }, collect);
  handle({ t: 'design' }, collect);
  handle({ t: 'plant', chosen: 'A' }, collect);
  expect(messages.filter(m => m.t === 'error')).toEqual([]);
  const geo = messages.find(m => m.t === 'analyzed')!.geo;
  const panel = messages.find(m => m.t === 'planted')!.P;
  const parkSite = { ...site, src: 'MR park:1' };
  const sheets = buildAlbom({ ...only, site: parkSite });
  const plantSvg = sheets.find(s => s.id === 'ekish')?.svg ?? '';
  expect.soft(plantSvg.match(/data-garage="protect"/g)).toHaveLength(1);
  expect.soft(plantSvg.match(/data-garage="review"/g)).toHaveLength(1);
  expect.soft(retainedTrees(geo.trees)?.features.map(f => f.properties.garage).sort()).toEqual(['protect','review']);
  expect.soft(plantSvg).toContain('Mavjud daraxt, saqlanadi');
  const park = sheets.find(s => s.id === 'saqlash');
  expect.soft(geo.trees).toHaveProperty('features.length', 4);
  expect.soft(geo).toHaveProperty('garages.features.length', 1);
  expect.soft(panel.counts).toMatchObject({ kesiladi: 1, kochiriladi: 1, protect: 1, review: 1, saqlanadi: 0 });
  expect.soft(park?.svg ?? '').toMatch(/>Jami \(reyestr\)<\/text><text[^>]*>4<\/text>/);
  const ua = { ...all, ua: true };
  expect(quantities({ C: ua, DO: full.DO.A, PL: null, N: null, hovli: true }).some(x => ['kochirish', 'kesish'].includes(x.k))).toBe(false);
  expect(qc(ua, full.A, full.DO.A, { hovli: true }).filter(r => r.n === 'Yer osti avtoturargohi').map(r => [r.k, r.v])).toEqual([['tekshirilsin', '4']]);
  // Loyihaning inventari bir xil, tashqaridan berilgan boshqa norma uni almashtirmaydi.
  const uaPlant = buildAlbom({ ...only, site: { ...parkSite, ua: true }, C: ua }).find(s => s.id === 'ekish')?.svg ?? '';
  expect.soft(uaPlant).toContain('Tekshirilsin');
  expect.soft(uaPlant).not.toContain('Mavjud daraxt, saqlanadi');
  const mismatch = qc(ua, full.A, full.DO.A, { hovli: true, norm: parkNorm({ ...site, ua: false }, true) });
  expect(mismatch.filter(r => r.n === 'Yer osti avtoturargohi').map(r => [r.k, r.v])).toEqual([['tekshirilsin', '4']]);
  // Botiq kontur ichidagi boʻshliq garajga kirmaydi.
  const concave: XY[] = [[19,-5],[30,-5],[30,5],[25,5],[25,-1],[23,-1],[23,5],[19,5]];
  doc.garages = [{ ...garage, ring: concave.map(F.toGeo) }];
  expect((await refresh()).trees.map(t => t.p)).toEqual([points[0]]);
  data.trees[2] = { ...data.trees[2], sp: 'Tut', d: 30 };
  doc.garages = [{ ...garage, kind: 'yer_usti' }];
  expect((await refresh()).trees).toEqual(base.trees);
  const ordinary = await refresh(), regular = calculate(ordinary);
  const sheetRegular = buildAlbom({ ...src, site: parkSite, C: ordinary, A: regular.A, D: regular.DO, cls: regular.cls }).find(s => s.id === 'saqlash');
  expect(sheetRegular).toBeDefined();
  expect.soft(sheetRegular?.svg).not.toContain('Yer osti avtoturargohi');
  expect.soft(sheetRegular?.svg).not.toContain('Saqlanishi shart obyektlar');
}, 60000);
