import { describe, expect, it } from 'vitest';
import { joyla, panjara, BW, RW, RH, CAP, type Joy, type Qator } from '../../src/render/doska';

/* 22.12 (egasi: «Render taxtasida bogʻlanishlar chiroyli boʻlsin»): Taxta joylashuvi — sof hisob.
   Qoida: hech bir rasm yoki ochiq karta boshqasini yopmaydi; hosila oʻngda; asosiy sim tekis. */
const t = (id: string, ota = '', tur: 'base' | 'res' | 'vid' = ota ? 'res' : 'base') => ({ id, tur, ota, img: '', nom: id, izoh: '', title: id });
const Q: Qator[] = [
  { id: 'A', tugun: [t('A'), t('a1', 'A'), t('a2', 'a1'), t('a3', 'a1'), t('a4', 'A')] },
  { id: 'B', tugun: [t('B'), t('b1', 'B'), t('b2', 'b1', 'vid')] },
];
const past = (j: Joy) => j.y + j.h + (j.w > 300 ? 0 : CAP);   // rasm ostida nomi bor, kartada yoʻq
const ust = (a: Joy, b: Joy) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < past(b) && b.y < past(a);
const toqnash = (m: Map<string, Joy>) => { const L = [...m], r: string[] = []; L.forEach(([i, a], n) => L.slice(n + 1).forEach(([k, b]) => { if (ust(a, b)) r.push(`${i}×${k}`); })); return r; };

describe('Taxta daraxti', () => {
  it('rasmlar ustma-ust tushmaydi, hosila otasining oʻngida', () => {
    const { joy } = joyla(Q, []);
    expect(toqnash(joy)).toEqual([]);
    for (const q of Q) for (const x of q.tugun) if (x.ota) expect(joy.get(x.id)!.x).toBeGreaterThan(joy.get(x.ota)!.x + (x.ota.length === 1 ? BW : RW));
  });
  it('birinchi hosilaga sim tekis chiqadi', () => {
    const { joy } = joyla(Q, []), y = (id: string) => joy.get(id)!.y + joy.get(id)!.lang;
    expect(y('a1')).toBeCloseTo(y('A'), 5); expect(y('a2')).toBeCloseTo(y('a1'), 5); expect(y('b1')).toBeCloseTo(y('B'), 5);
  });
  it('yangi amal kartasi oʻz oʻrnini oladi: qolganlari surilib joy beradi', () => {
    const k = { key: 'yangi', ota: 'a1', tur: 'yozuv' as const, w: 320, h: 210 }, { joy } = joyla(Q, [k], 'a1');
    expect(toqnash(joy)).toEqual([]); expect(joy.get('yangi')!.x).toBe(joy.get('a2')!.x);
  });
  it('tanlangan rasm ostidagi qatorga ham joy qoladi', () => {
    const a = joyla(Q, []).joy, b = joyla(Q, [], 'a2').joy;
    expect(b.get('a3')!.y - b.get('a2')!.y).toBeGreaterThan(a.get('a3')!.y - a.get('a2')!.y);
  });
});

describe('Film: rasmlar toʻrga teriladi', () => {
  const ids = [...Array(8)].map((_, i) => `r${i}`);
  it.each([[1440, 560], [1024, 240], [390, 480], [820, 700]])('%i × %i ekranga hammasi sigʻadi', (W, H) => {
    const { joy, quti } = panjara(ids, W, H); expect(joy.size).toBe(8); expect(toqnash(joy)).toEqual([]);
    const k = Math.min(1, (W - 56) / quti[2], (H - 56) / quti[3]); expect(quti[2] * k).toBeLessThanOrEqual(W); expect(quti[3] * k).toBeLessThanOrEqual(H); expect(k).toBeGreaterThan(.3);
  });
  it('film yaratilayotganda uning oʻrni oʻngda, hamma kadrdan keyin', () => {
    const { joy } = panjara(ids, 1440, 560, 'film'), f = joy.get('film')!;
    expect(Math.max(...ids.map(i => joy.get(i)!.x + RW))).toBeLessThan(f.x); expect(f.h).toBe(RH); expect(toqnash(joy)).toEqual([]);
  });
});
