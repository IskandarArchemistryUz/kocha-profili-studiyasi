// Zona tekshiruvchisi (16.12.2026): Koʻchasoz zona xaritasi boʻyicha render natijasini zona-zona oʻqish.
// Haqiqiy NB3 natijalarida (7 rasm) Python prototipi (tekshir.py) bilan foizlar aynan bir xil chiqdi — bu yerda sintetik koʻcha.
import { describe, it, expect } from 'vitest';
import { checkZones, classify, fixMarks, type ZoneRef } from '../../src/render/zonacheck';

const W = 1000, H = 400, CY0 = 160, CY1 = 240;   // oʻtish joyi qatorlari
// chapdan oʻngga: trotuar, velo, yashil tasma, qatnov qismi, velo, trotuar
const BANDS: [ZoneRef, number, number][] = [
  [{ id: 'P1', t: 'piy', c: '#ffe0a0' }, 0, 150],
  [{ id: 'V1', t: 'velo', c: '#ff8080', x: 'zebra' }, 150, 300],
  [{ id: 'Y1', t: 'yash', c: '#a0ffa0', x: 'plita' }, 300, 450],
  [{ id: 'Q1', t: 'qat', c: '#a0a0ff', x: 'zebra' }, 450, 700],
  [{ id: 'V2', t: 'velo', c: '#ff60c0', x: 'zebra' }, 700, 850],
  [{ id: 'P2', t: 'piy', c: '#ffff60' }, 850, 1000],
];
const ZONES = BANDS.map(b => b[0]);
const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const SURF: Record<string, number[]> = { piy: [182, 178, 170], velo: [190, 62, 50], yash: [78, 140, 58], qat: [58, 60, 62] };
const GREY = [196, 194, 188], WHITE = [240, 240, 238];

function maps(): { zona: Uint8ClampedArray; otish: Uint8ClampedArray } {
  const zona = new Uint8ClampedArray(W * H * 4), otish = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (const [z, x0, x1] of BANDS) for (let x = x0; x < x1; x++) {
    const i = (y * W + x) * 4, c = hex(z.c), on = y >= CY0 && y < CY1 && x >= 150 && x < 850;
    zona.set([...c, 255], i); otish.set(on ? [255, 255, 255, 255] : [0, 0, 0, 255], i);
  }
  return { zona, otish };
}
/** «render»: har zona oʻz qoplamasida; oʻtish — zebra (10 px oq / 10 px asos) yoki yashil tasmada plita. f — buzish */
function render(f: (t: string, x: number, y: number) => number[] | null = () => null): Uint8ClampedArray {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (const [z, x0, x1] of BANDS) for (let x = x0; x < x1; x++) {
    const on = y >= CY0 && y < CY1 && x >= 150 && x < 850;
    const c = f(z.t, x, y) ?? (on ? (z.t === 'yash' ? GREY : Math.floor(x / 10) % 2 ? WHITE : SURF[z.t]) : SURF[z.t]);
    d.set([...c, 255], (y * W + x) * 4);
  }
  return d;
}
const count = (a: Uint8ClampedArray) => a.reduce((s, v) => s + (v ? 1 : 0), 0);

describe('zona tekshiruvchisi', () => {
  it('piksel sinflari: qizil asfalt, oʻt, oq zebra, ochiq plita', () => {
    const px = new Uint8ClampedArray([190, 62, 50, 255, 78, 140, 58, 255, 240, 240, 238, 255, 196, 194, 188, 255, 58, 60, 62, 255]);
    expect([...classify(px)]).toEqual([2, 1, 4, 8, 0]);
  });

  it('toʻgʻri render — 100 %, yiqilgan joy yoʻq, tuzatish kerak emas', () => {
    const { zona, otish } = maps(), r = checkZones(render(), zona, otish, W, H, ZONES);
    expect(r.score).toBe(1);
    expect(r.n).toBe(6 + 4 + 1);   // 6 sirt, 4 oʻtish, ikki tomon velo (yashil tasma bitta)
    expect(count(r.fail)).toBe(0);
    expect(fixMarks(r)).toEqual([]);
  });

  it('bir tomonda velo yoʻlakka oʻt chiqqan va oʻtish uzilgan — faqat V2 yiqiladi, niqob faqat oʻsha joyda', () => {
    const { zona, otish } = maps();
    const r = checkZones(render((_t, x) => (x >= 700 && x < 850 ? SURF.yash : null)), zona, otish, W, H, ZONES, 3);
    const v2 = r.items.find(i => i.id === 'V2')!, v1 = r.items.find(i => i.id === 'V1')!;
    expect(v1.ok).toBe(true); expect(v1.okx).toBe(true);
    expect(v2.ok).toBe(false); expect(v2.okx).toBe(false);
    expect(r.sym.find(s => s.t === 'velo')!.ok).toBe(false);
    expect(r.score).toBeCloseTo(8 / 11, 5);
    // niqob: V2 bandi ichida (3 px kengaytirish bilan), boshqa zonalarga oʻtmaydi
    for (let y = 0; y < H; y += 7) for (let x = 0; x < W; x += 3) if (r.fail[y * W + x]) expect(x >= 697 && x < 853).toBe(true);
    expect(count(r.fail)).toBeGreaterThan(150 * 300);
    const t = fixMarks(r).map(m => m.text).join(' ');
    expect(t).toMatch(/zebra/); expect(t).toMatch(/red asphalt/);
    expect(fixMarks(r).every(m => m.whole === false && m.text.length <= 240)).toBe(true);
  });

  it('yashil tasmada oʻtish joyi oʻt bilan qoplangan — plita yiqiladi, koʻrsatma plita haqida', () => {
    const { zona, otish } = maps();
    const r = checkZones(render((t, _x, y) => (t === 'yash' && y >= CY0 && y < CY1 ? SURF.yash : null)), zona, otish, W, H, ZONES);
    const y1 = r.items.find(i => i.id === 'Y1')!;
    expect(y1.ok).toBe(true); expect(y1.okx).toBe(false);
    const m = fixMarks(r);
    expect(m).toHaveLength(1);
    expect(m[0].text).toMatch(/paving path/);
  });
});
