import { expect, it } from 'vitest';
import { boglar } from './bog_lib';
import { qc } from '../../src/bogshunos/nazorat';
import type { Variant, XY } from '../../src/bogshunos/types';

it('sportga joy yetishmasa sababi va tinchroq taklif koʻrinadi', () => {
  const { C,A,DO } = boglar()[4].yukla(), d = DO.A;
  const V: Variant = { ...d.V, blocks: [], miss: [{ el:'basket', why:'boʻsh joy topilmadi' }] };
  const q = qc(C,A,{...d,V});
  expect(q.some(r=>r.k==='Taklif' && r.v==='Workout maydonchasi' && r.n===V.miss![0].why)).toBe(true);
  V.miss!.push({el:'workout',why:'boʻsh joy topilmadi'});
  expect(qc(C,A,{...d,V}).some(r=>r.v==='Workout maydonchasi')).toBe(false);
},60000);

it('11 % nishabdagi sokin bogʻga terrasa taklif etiladi, tekis joyga emas', () => {
  const { C,A,DO } = boglar()[4].yukla(), d = DO.A;
  const V: Variant = { ...d.V, blocks: [{id:'b1',el:'sokin_bog',p:[C.G.cx(5),C.G.cy(5)],a:0,rule:''}] };
  const check = (s:number) => qc({...C,S:C.G.f32(s)},A,{...d,V}).some(r=>r.k==='Sokin bogʻ' && r.v==='Terrasa' && r.s==='ogoh');
  expect(check(11)).toBe(true);
  expect(check(0)).toBe(false);
},60000);

it('qoʻlda ekilgan daraxtning devorgacha masofasi', () => {
  const { C,A,DO } = boglar()[4].yukla(), d = DO.A;
  const r: XY[] = [[0,0],[10,0],[10,10],[0,10]];
  const V: Variant = { ...d.V, daraxt:[[13,5]] };
  const rows = qc({...C,uylar:[{r,res:true}],blds:[]},A,{...d,V});
  expect(rows.some(q=>q.k==='Daraxtlar' && q.s==='xato' && q.v==='3.00 m')).toBe(true);
},60000);
