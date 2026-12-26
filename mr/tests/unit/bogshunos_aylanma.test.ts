import { expect, it } from 'vitest';
import { boglar } from './bog_lib';
import { qc } from '../../src/bogshunos/nazorat';
import type { Variant, XY } from '../../src/bogshunos/types';

it('zinaning aynan ikkala uchi bir tarmoqda boʻlishi kerak', () => {
  const { C, A, DO } = boglar()[4].yukla();
  const d = DO.A;
  const path = (tier: Variant['paths'][number]['tier'], ...g: XY[]) => ({ g, tier, w: 2 });
  const zina = path('zina', [0,0], [20,0]);
  function check(paths: Variant['paths']) {
    const V = { ...d.V, paths: [zina, ...paths], bridges: [], gates: [], m: { ...d.V.m, zina: 20, rampa: paths.some(p => p.tier === 'rampa') ? 15 : 0 } };
    return qc(C,A,{ ...d,V }).find(r => r.k === 'Zinalar')!.s;
  }
  expect.soft(check([path('rampa',[40,40],[55,40])])).toBe('ogoh');
  const a = path('asosiy',[0,0],[0,10],[10,10]), b = path('asosiy',[10,10],[20,10],[20,0]);
  expect.soft(check([a,b])).toBe('ok');
  expect.soft(check([a,{ ...b, grade: 9 }])).toBe('ogoh');
  expect.soft(check([a,path('rampa',[10,10],[20,10],[20,0])])).toBe('ok');
},60000);
it('ajralgan darvoza bitta yaxlit yoʻl boʻlganida ham topiladi', () => {
  const { C,A,DO } = boglar()[4].yukla(), d=DO.A;
  const V: Variant = { ...d.V, paths:[{ g:[[0,0],[20,0]],tier:'asosiy',w:2 }],bridges:[],
    gates:[[0,0],[20,0],[0,22]].map(p=>({p:p as XY,f:1,main:false})) };
  expect(qc(C,A,{...d,V}).some(r=>r.s==='xato' && r.v.includes('2 / 3') && r.v.includes('№3'))).toBe(true);
},60000);
