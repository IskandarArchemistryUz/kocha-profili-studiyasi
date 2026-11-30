import { describe, it, expect } from 'vitest';
import { parseMark, classify, bucket } from '../../src/core/crash_mark';

describe('taxminiy qulash belgisi', () => {
  it('belgi yoʻq — hech narsa', () => {
    expect(classify(parseMark(null), false)).toBe(null);
  });
  it('koʻrinib turgan tab oʻchgan — qulash', () => {
    const m = parseMark(JSON.stringify({ id: 'a', v: 'visible', h: 900, t: 0, b: 0 }));
    expect(classify(m, false)).toBe('err/crash');
  });
  it('fondagi tab yoki brauzer tushirgan — qulash emas', () => {
    const hid = parseMark(JSON.stringify({ id: 'a', v: 'hidden', h: 100, t: 0, b: 0 }));
    expect(classify(hid, false)).toBe('err/bg-kill');
    const vis = parseMark(JSON.stringify({ id: 'a', v: 'visible', h: 100, t: 0, b: 0 }));
    expect(classify(vis, true)).toBe('err/bg-kill');
  });
  it('eski «1» belgi hali qulash sifatida oʻqiladi', () => {
    expect(classify(parseMark('1'), false)).toBe('err/crash');
  });
  it('panel matni qoʻpol oraliqlarda', () => {
    const m = parseMark(JSON.stringify({ id: 'a', v: 'visible', h: 812, t: 1000, b: 1000 + 12 * 60000 }))!;
    expect(bucket(m, 390, 4)).toBe('1000 MB gacha · qurilma 4 GB · telefon · 10–60 daq');
    expect(bucket({ ...m, h: 0, t: 0, b: 0 }, 1440)).toBe('xotira ? · desktop');
  });
});
