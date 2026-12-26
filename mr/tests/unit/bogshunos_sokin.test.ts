import { expect, it } from 'vitest';
import { etalon, hovli, halqaHalqa } from './bog_lib';
import { blockRing } from '../../src/bogshunos/dastur';
import { qc } from '../../src/bogshunos/nazorat';

it('Master rejadan kelgan sport maydonchasi sokin joy tanlashda hisobga olinadi', async () => {
  const { C, A, DO } = await hovli(etalon('etalon-yt'), 'hovli:1');
  const d = DO.B, b = d.V.blocks!.find(q => q.el === 'kattalar_m')!;
  const gap = Math.min(...C.pitches.flat().map(pg => halqaHalqa(blockRing(b), pg[0])));
  // Bu namuna uchun regressiya chegarasi, meʼyor emas. Avval oraliq 4,26 m edi.
  expect.soft(gap).toBeGreaterThan(10);
  const row = qc(C, A, d, { hovli: true }).find(r => r.k === 'Shovqinli va sokin elementlar orasi');
  expect(row).toBeDefined();
}, 60000);
