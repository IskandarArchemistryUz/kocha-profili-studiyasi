import { expect, it } from 'vitest';
import { etalon, hovli } from './bog_lib';
import { mpolyDist } from '../../src/bogshunos/masofa';
import type { XY } from '../../src/bogshunos/types';

it('MU 0 A da yoʻlak bolalar maydonining asl chetigacha yetadi', async () => {
  const { DO } = await hovli(etalon('etalon-mu'), 'hovli:0');
  const V = DO.A.V;
  // 2,54 m li tutashuvda 9,892 m oʻrniga 9,90 m gacha yaxlitlash 7,5 mm ochiq chok qoldirgan.
  for (const x of [-5,-4,-3]) {
    const edge: XY = [x,9.892469537787989];
    expect(mpolyDist(edge, V.prog.bolalar)).toBeLessThan(0.001);
    expect(mpolyDist(edge, V.pave!)).toBeLessThan(0.001);
    expect(mpolyDist([x,edge[1]-0.02], V.pave!)).toBeGreaterThan(0.01);
  }
},60000);
