import { describe, it, expect } from 'vitest';
import { ringDist, TREE_NEAR, loadRegistry } from '../../src/core/trees';

/** 12.12 (egasi: «daraxtlar turibdiyu?»): reyestr daraxtlari koʻcha chetida — chegaradan 25 m gacha ham olinadi */
const R: [number, number][] = [[69.3760, 41.3320], [69.3780, 41.3320], [69.3780, 41.3335], [69.3760, 41.3335]];
describe('chegara atrofidagi daraxtlar', () => {
  it('masofa: tomon ustida 0, 0,0002° sharqda ≈ 17 m', () => {
    expect(ringDist([69.3770, 41.3320], R)).toBeLessThan(0.01);
    const d = ringDist([69.3782, 41.3328], R); expect(d).toBeGreaterThan(15); expect(d).toBeLessThan(19);
    expect(TREE_NEAR).toBe(25);
  });
  it('yuklash: ichidagi va 25 m gacha — olinadi, uzoqdagi — yoʻq; stat hammasini sanaydi', async () => {
    const rows = [[69.3770, 41.3328, 'Oq tut', 10, 3, 6, 1], [69.3782, 41.3328, 'Chinor', 20, 5, 9, 1], [69.3800, 41.3328, 'Uzoq', 5, 2, 3, 0]];
    const f = (async () => new Response(JSON.stringify({ trees: rows }))) as unknown as typeof fetch;
    const inR = (ll: [number, number]) => ll[0] > 69.376 && ll[0] < 69.378 && ll[1] > 41.332 && ll[1] < 41.3335;
    const stat = { all: 0 }, t = await loadRegistry([69.3755, 41.3315, 69.3805, 41.334], 'https://x', f, ll => inR(ll) || ringDist(ll, R) <= TREE_NEAR, stat);
    expect(t.map(x => x.sp)).toEqual(['Oq tut', 'Chinor']); expect(stat.all).toBe(3);
  });
});

import { factTrees } from '../../src/core/trees';
describe('12.12: atrofdagi daraxt — faqat maket', () => {
  it('fakt roʻyxatiga kirmaydi', () => {
    expect(factTrees([{ at: [0, 0] }, { at: [1, 1], atrof: true }, { at: [2, 2], src: 'reyestr' }]).map(t => t.at[0])).toEqual([0, 2]);
    expect(factTrees(undefined)).toEqual([]);
  });
});
import { migrate, newMrProject } from '../../src/core/doc';
describe('12.12: atrof belgisi saqlanadi', () => {
  it('migrate uni tashlab yubormaydi', () => {
    const p = { ...newMrProject('S'), treeInv: [{ at: [69.37, 41.33], src: 'reyestr' }, { at: [69.371, 41.33], src: 'reyestr', atrof: true }] };
    expect(migrate(JSON.parse(JSON.stringify(p))).treeInv?.map(t => !!t.atrof)).toEqual([false, true]);
  });
});
