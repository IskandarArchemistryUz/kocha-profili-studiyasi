import { expect, it } from 'vitest';
import { etalon, hovliMalumot, hovli } from './bog_lib';
import { qc } from '../../src/bogshunos/nazorat';
import { context } from '../../src/bogshunos/analyze';
import { frame } from '../../src/core/geo';
import { mergeMr, mrCtx } from '../../src/bogshunos/frommr';
import type { XY } from '../../src/bogshunos/types';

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
  const { A, DO } = await hovli(doc, id);
  for (const variant of Object.values(DO)) {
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
  doc.garages = [{ ...garage, kind: 'yer_usti' }];
  expect((await refresh()).trees).toEqual(base.trees);
}, 60000);
