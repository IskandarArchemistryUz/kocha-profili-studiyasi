/** 23.12: karnizli qiya tomda devor tepasidagi tasma tom yuzasini teshib chiqmaydi (tom devordan tashqarida shu sathdan pastroq oʻtadi) */
import { describe, expect, it } from 'vitest';
import type { XY } from '../../src/core/geo';
import { buildFacade, type PartIn } from '../../src/scene/facade3d';

const ring: XY[] = [[0, 0], [30, 0], [30, 15], [0, 15]];
const P: PartIn = { ring, z0: 0, floors: 5, fh: 3, kind: 'res', spec: { id: 'klassik', w: 0.5, sill: 0.9, head: 2.4 }, bal: null, skip: () => false, floor0: 0, bands: true };
/** devor tepasidan 0,25 m pastgacha va devordan tashqarida turgan tasma nuqtalari */
const tepada = (p: number[]) => { let n = 0; for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 14.7 && (p[i] < -0.05 || p[i] > 30.05 || -p[i + 2] < -0.05 || -p[i + 2] > 15.05)) n++; return n; };

describe('devor tepasidagi tasma', () => {
  it('tekis tomda va karnizsiz qiya tomda bor', () => expect(tepada(buildFacade([P]).trim.pos)).toBeGreaterThan(0));
  it('karnizli qiya tom ostida yoʻq, qavatlararo tasmalar joyida', () => {
    const G = buildFacade([{ ...P, cap: false }]), oddiy = buildFacade([P]);
    expect(tepada(G.trim.pos)).toBe(0);
    expect(G.trim.pos.length).toBeGreaterThan(0); expect(G.glass.pos).toEqual(oddiy.glass.pos); expect(G.wall.pos).toEqual(oddiy.wall.pos);
  });
});
