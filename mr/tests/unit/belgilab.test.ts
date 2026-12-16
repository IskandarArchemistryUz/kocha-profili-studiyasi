// Belgilab tahrirlash (16.12.2026 prototip): niqob, chetini yumshatish, asl ustiga qo'yish — belgilanmagan joy piksel-piksel o'zgarmaydi
import { describe, it, expect } from 'vitest';
import { composite, growByChange, isWhole, colorShift, dilate, feather, fitSize, markCenter, maskPad, outsideChange, readyMarks, share, whyNot, MASK_MAX_PX, type Mark } from '../../src/render/belgilab';

const W = 120, H = 80;
/** to'rtburchak alfa: [x0,x1) × [y0,y1) = 255 */
function rect(x0: number, y0: number, x1: number, y1: number): Uint8ClampedArray {
  const a = new Uint8ClampedArray(W * H);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) a[y * W + x] = 255;
  return a;
}
function solid(r: number, g: number, b: number): Uint8ClampedArray {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let p = 0; p < W * H; p++) { d[p * 4] = r; d[p * 4 + 1] = g; d[p * 4 + 2] = b; d[p * 4 + 3] = 255; }
  return d;
}
/** asl rasm — har piksel boshqacha (o'zgarmaganini aniq tekshirish uchun) */
function noise(): Uint8ClampedArray {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let p = 0; p < W * H; p++) { d[p * 4] = (p * 37) % 256; d[p * 4 + 1] = (p * 91) % 256; d[p * 4 + 2] = (p * 13) % 256; d[p * 4 + 3] = 255; }
  return d;
}
const mark = (text: string, n = 1): Mark => ({ id: 'm' + text, text, strokes: Array.from({ length: n }, () => ({ tool: 'brush' as const, r: 0.02, pts: [[0.2, 0.2], [0.4, 0.4]] as [number, number][] })) });

describe('belgilab — niqob', () => {
  it('kengaytirish: belgi har tomonga r piksel oʻsadi, tashqarisi 0', () => {
    const a = dilate(rect(50, 30, 60, 40), W, H, 3);
    expect(a[30 * W + 47]).toBe(255); expect(a[30 * W + 46]).toBe(0);
    expect(a[42 * W + 62]).toBe(255); expect(a[43 * W + 62]).toBe(0);
    expect(share(a)).toBeCloseTo((16 * 16) / (W * H), 5);
  });
  it('yumshatish: ichi toʻliq, chegarada ~50 %, uzoqda 0 — keskin chiziq qolmaydi', () => {
    const f = feather(rect(40, 20, 80, 60), W, H, 6);
    expect(f[40 * W + 60]).toBe(255);
    expect(f[40 * W + 40]).toBeGreaterThan(90); expect(f[40 * W + 40]).toBeLessThan(170);
    expect(f[40 * W + 30]).toBe(0);
    for (let x = 34; x < 46; x++) expect(f[40 * W + x + 1]).toBeGreaterThanOrEqual(f[40 * W + x]);   // monoton
  });
  it('model oʻlchami: uzun tomoni ≤ 2048 va ≤ 4,19 MP (Nano Banana 3 niqob rejimi)', () => {
    expect(fitSize(2720, 1530)).toEqual({ w: 2048, h: 1152 });
    const s = fitSize(4096, 4096); expect(s.w * s.h).toBeLessThanOrEqual(MASK_MAX_PX); expect(s.w).toBe(2048);
    const t = fitSize(2048, 2600, 4096); expect(t.w * t.h).toBeLessThanOrEqual(MASK_MAX_PX);
    expect(fitSize(800, 600)).toEqual({ w: 800, h: 600 });
    const p = maskPad(2048); expect(p.grow).toBe(12);
  });
});

describe('belgilab — asl ustiga qoʻyish', () => {
  it('niqobdan tashqarida natija qanday boʻlmasin — aynan asl piksel; ichida — natija', () => {
    const orig = noise(), edit = solid(10, 200, 30), a = feather(rect(40, 20, 80, 60), W, H, 4);
    const out = composite(orig, edit, a);
    let same = 0, outside = 0;
    for (let p = 0; p < W * H; p++) if (a[p] === 0) { outside++; if (out[p * 4] === orig[p * 4] && out[p * 4 + 1] === orig[p * 4 + 1] && out[p * 4 + 2] === orig[p * 4 + 2]) same++; }
    expect(outside).toBeGreaterThan(W * H * 0.6);
    expect(same).toBe(outside);
    const c = (40 * W + 60) * 4; expect([out[c], out[c + 1], out[c + 2]]).toEqual([10, 200, 30]);
  });
  it('model rangni umumiy siljitsa — tashqaridan oʻlchab natija tuzatiladi (±24 bilan cheklangan)', () => {
    const orig = solid(100, 120, 140), edit = solid(110, 112, 140), keep = rect(40, 20, 80, 60);
    expect(colorShift(orig, edit, keep)).toEqual([-10, 8, 0]);
    expect(colorShift(solid(0, 0, 0), solid(200, 0, 0), keep)[0]).toBe(-24);
    const out = composite(orig, edit, keep, colorShift(orig, edit, keep));
    const c = (40 * W + 60) * 4; expect([out[c], out[c + 1], out[c + 2]]).toEqual([100, 120, 140]);
  });
  it('tashqaridagi oʻzgarish ulushi (asl holiga qaytarilgani haqida yozuv uchun)', () => {
    const orig = solid(100, 100, 100), keep = rect(0, 0, 60, 80), edit = solid(100, 100, 100);
    expect(outsideChange(orig, edit, keep)).toBe(0);
    for (let y = 0; y < H; y++) for (let x = 60; x < 90; x++) { const i = (y * W + x) * 4; edit[i] = 220; }   // tashqi yarmining yarmi
    expect(outsideChange(orig, edit, keep)).toBeCloseTo(0.5, 1);
  });
});

describe('belgilab — belgilar', () => {
  it('yuborishdan oldin: chizilmagan — «belgilang», izohsiz — raqami bilan', () => {
    expect(whyNot([{ id: 'a', text: '', strokes: [] }])).toBe('Rasmda oʻzgartiriladigan joyni belgilang');
    expect(whyNot([mark('tom'), mark('')])).toBe('2-belgiga izoh yozing');
    expect(whyNot([mark('tom'), { id: 'b', text: '', strokes: [] }])).toBe('');
    expect(readyMarks([mark('tom'), { id: 'b', text: 'x', strokes: [] }, mark('  ')]).map(m => m.text)).toEqual(['tom']);
  });
  it('belgi markazi — raqam yozuvi joyi; oʻchirgʻich hisobga olinmaydi', () => {
    const m: Mark = { id: 'a', text: 't', strokes: [{ tool: 'lasso', pts: [[0, 0], [1, 0], [1, 1], [0, 1]] }, { tool: 'erase', r: 0.1, pts: [[0.9, 0.9]] }] };
    expect(markCenter(m)).toEqual([0.5, 0.5]);
    expect(markCenter({ id: 'b', text: '', strokes: [] })).toBeNull();
  });
});

describe('16.12 butun obyektga yoyish (growByChange)', () => {
  it('belgiga tutash oʻzgargan joy (butun seksiya) qabul qilinadi, uzoqdagi oʻzgarish va limitdan tashqari — yoʻq', () => {
    const w = 100, h = 60, n = w * h;
    const orig = new Uint8ClampedArray(n * 4).fill(120), edit = orig.slice();
    const paint = (x0: number, y0: number, x1: number, y1: number) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4; edit[i] = 40; edit[i + 1] = 80; edit[i + 2] = 220; } };
    paint(20, 10, 60, 50);   // bino seksiyasi — model butunini oʻzgartirdi
    paint(80, 10, 95, 50);   // boshqa bino — belgiga tutash emas
    for (let p = 0; p < n; p += 37) edit[p * 4] += 30;   // shovqin (yakka piksellar)
    const seed = new Uint8ClampedArray(n), lim = new Uint8ClampedArray(n).fill(255);
    for (let y = 25; y < 32; y++) for (let x = 30; x < 36; x++) seed[y * w + x] = 255;   // faqat kichik nuqta belgilangan
    const r = growByChange(orig, edit, seed, lim, w, h);
    expect(r[12 * w + 22]).toBe(255); expect(r[48 * w + 58]).toBe(255);   // seksiya burchaklari ham
    expect(r[30 * w + 88]).toBe(0);   // boshqa bino
    expect(r[5 * w + 5]).toBe(0);     // shovqin
    const lim2 = new Uint8ClampedArray(n); for (let y = 0; y < h; y++) for (let x = 0; x < 45; x++) lim2[y * w + x] = 255;
    const r2 = growByChange(orig, edit, seed, lim2, w, h);
    expect(r2[30 * w + 50]).toBe(0); expect(r2[30 * w + 40]).toBe(255);   // limitdan nariga oʻtmaydi
  });
  it('whole berilmasa — yoqilgan, false — oʻchiq', () => {
    expect(isWhole({ id: 'a', text: '', strokes: [] })).toBe(true);
    expect(isWhole({ id: 'a', text: '', strokes: [], whole: false })).toBe(false);
  });
});
