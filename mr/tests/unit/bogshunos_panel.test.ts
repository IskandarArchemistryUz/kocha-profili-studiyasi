import { beforeAll, describe, expect, it } from 'vitest';
import { etalon, hovliMalumot, OPT } from './bog_lib';
import { oqi } from './svg_lib';
import { handle, type ModOut, type WIn, type WOut } from '../../src/bogshunos/worker';
import { jamiOraliq } from '../../src/bogshunos/smetavaraq';
import { mpArea } from '../../src/bogshunos/masofa';

/**
 * Qabul sinovi: panel va albom bir xil gapiradi (22.12.2026, 3-bosqich «Albom va smeta»).
 * Paneldagi jami albomdagi smeta varagʻidan farq qilsa, foydalanuvchi qaysi biriga ishonishni bilmaydi. Hisob sahifadagi yoʻl bilan yuritiladi: worker xabarlari ketma-ket.
 */
const sora = (m: WIn): Extract<WOut, { t: string }> => { let r: WOut | null = null; handle(m, x => { if (x.t !== 'progress') r = x; }); if (!r || (r as WOut).t === 'error') throw new Error(JSON.stringify(r)); return r as WOut; };
const albom = (til?: 'uz' | 'ru' | 'en') => (sora({ t: 'albom', chosen: 'B', lines: [], tu: [], prices: {}, ...(til ? { til } : {}) } as WIn) as Extract<WOut, { t: 'albom' }>).sheets;
const modul = (til?: 'uz' | 'ru' | 'en'): ModOut => (sora({ t: 'modul', chosen: 'B', lines: [], tu: [], prices: {}, ...(til ? { til } : {}) } as WIn) as Extract<WOut, { t: 'modul' }>).M;
const matn = (svg: string) => oqi(svg).matn.map(t => t.s);
let m2 = 0;

describe('Panel va albom', () => {
  beforeAll(async () => {
    const { site, data } = await hovliMalumot(etalon('etalon-yt'), 'hovli:1'); m2 = mpArea([[site.boundary]]);
    const n = 40, st = 10; data.dem = { x0: -200, y0: -200, step: st, nx: n, ny: n, z: Array.from({ length: n * n }, (_, i) => 450 + (i % n) * st * 0.01), src: 'sinov' };   // relyefsiz tepalikning yer ishi hisoblanmaydi
    sora({ t: 'analyze', site, data, opt: OPT } as WIn); sora({ t: 'design' } as WIn);
  }, 60000);
  it('jami oraliq va 1 m² narxi panelda ham, albomda ham bir xil', () => {
    const M = modul(), q = matn(albom().find(s => s.id === 'smeta')!.svg); expect(M.m2).toBeCloseTo(m2, 0);
    expect(M.smeta.lo).toBeGreaterThan(0); expect(M.smeta.hi).toBeGreaterThan(M.smeta.lo); expect(q).toContain(jamiOraliq(M.smeta));
  }, 60000);
  it('qoʻlda tepalik chizilsa, yer ishi ikkalasida ham jamiga qoʻshiladi', () => {
    const e0 = modul().smeta, ring = [[-30, -20], [0, -20], [0, 0], [-30, 0]] as [number, number][];
    sora({ t: 'edits', chosen: 'B', edits: [{ t: 'zone', kind: 'tepalik', ring, h: 1.5 }] } as unknown as WIn);
    const e1 = modul().smeta, q = matn(albom().find(s => s.id === 'smeta')!.svg), yer = (S: typeof e0) => S.lines.find(l => l.k === 'yer')?.q ?? 0;
    expect(yer(e1) - yer(e0)).toBeGreaterThan(200); expect(q).toContain(jamiOraliq(e1));   // 30 × 20 m, balandligi 1,5 m
    sora({ t: 'edits', chosen: 'B', edits: [] } as unknown as WIn);
  }, 60000);
  it('til: albom sarlavhalari va paneldagi smeta bandlari tanlangan tilda, sonlar oʻzgarmaydi', () => {
    const u = modul('uz'), r = modul('ru'), e = modul('en'); expect([r.smeta, e.smeta]).toEqual([u.smeta, u.smeta]); expect(Object.keys(u.nom).sort()).toEqual([...new Set(u.smeta.lines.map(l => l.k))].sort());
    for (const [n, b, m] of Object.values(r.nom)) { expect(n, 'ruscha band').toMatch(/[а-яё]/i); expect(n + b + m).not.toMatch(/[ʻʼ]/); } for (const [n, b, m] of Object.values(e.nom)) expect(n + b + m).not.toMatch(/[ʻʼ]|[а-яё]/i);
    expect(albom('ru').map(s => s.title).join(' ')).toMatch(/Ориентировочная смета/); expect(albom('en').map(s => s.title).join(' ')).not.toMatch(/[ʻʼа-яё]/i); expect(albom().map(s => s.title).join(' ')).toMatch(/Taxminiy smeta/);
  }, 90000);
});
